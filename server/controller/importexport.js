// controller/importExportController.js
const mongoose = require('mongoose');
const multer = require('multer');
const { parse } = require('csv-parse');
const { stringify } = require('csv-stringify');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

const DOMAIN_HEADERS = {
  academic: ['departments','course','specialisation','section','slot','semester','subject','subjectID'],
  physical: ['campus','block','floor','room','roomID','theoryOrLab','roomCapacity'],
  faculty: ['name','email','phoneNo','facultyID','department','subjectsCanTeach','preferredTiming','qualification','role'],
  students: ['name','email','phoneNo','department','course','specialisation','section','slot','enrollmentYear'],
};

// Create or reuse a flexible model for the given collection
function flexModel(collection) {
  const key = `Flex_${collection}`;
  try { return mongoose.model(key); } catch {
    const schema = new mongoose.Schema({}, { strict: false, collection });
    return mongoose.model(key, schema, collection);
  }
}

// Normalize header to a safe key
const norm = (h) => String(h || '').trim().replace(/\s+/g, '').replace(/[^\w]/g, '');

function computeSemesterFromEnrollment(enrollmentYear) {
  const y = Number(enrollmentYear);
  if (!y) return null;
  const now = new Date();
  const years = now.getFullYear() - y;
  const half = now.getMonth() >= 6 ? 2 : 1; // Jul-Dec as even semester half
  const sem = years * 2 + half; // rough estimate; adjust per institute rules if needed
  return sem > 0 ? sem : 1;
}

function mapAcademic(row) {
  const r = { ...row };
  // Ensure canonical keys
  r.departments = r.departments ?? r.department ?? '';
  r.subjectID = r.subjectID ?? r.subjectId ?? r.subjectid ?? '';
  r.slot = r.slot ?? r.slots ?? '';
  r.subject = r.subject ?? r.subjects ?? '';
  return r;
}
function mapPhysical(row) {
  const r = { ...row };
  r.roomCapacity = Number(r.roomCapacity || r.capacity || 0);
  r.theoryOrLab = String(r.theoryOrLab || '').toLowerCase() === 'lab' ? 'lab' : 'theory';
  return r;
}
function mapFaculty(row) {
  const r = { ...row };
  r.facultyID = r.facultyID || r.ID || r.id || '';
  if (typeof r.subjectsCanTeach === 'string') {
    r.subjectsCanTeach = r.subjectsCanTeach.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
  }
  if (typeof r.preferredTiming === 'string') {
    r.preferredTiming = r.preferredTiming.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
  }
  return r;
}
function mapStudents(row) {
  const r = { ...row };
  const sem = r.semester || computeSemesterFromEnrollment(r.enrollmentYear);
  if (sem) r.semester = Number(sem);
  return r;
}

async function upsertMany(domain, rows) {
  const col =
    domain === 'academic' ? 'academic' :
    domain === 'physical' ? 'physical' :
    domain === 'faculty' ? 'faculty' : 'students';
  const Model = flexModel(col);

  const ops = [];
  for (const raw of rows) {
    let row = raw;
    if (domain === 'academic') row = mapAcademic(row);
    if (domain === 'physical') row = mapPhysical(row);
    if (domain === 'faculty') row = mapFaculty(row);
    if (domain === 'students') row = mapStudents(row);

    // Define sensible upsert keys per domain
    let filter = null;
    if (domain === 'academic') {
      if (row.subjectID) filter = { subjectID: row.subjectID };
      else filter = { subject: row.subject, department: row.departments, course: row.course, specialisation: row.specialisation, section: row.section, slot: row.slot, semester: row.semester };
    } else if (domain === 'physical') {
      filter = row.roomID ? { roomID: row.roomID } : { campus: row.campus, block: row.block, floor: row.floor, room: row.room };
    } else if (domain === 'faculty') {
      filter = row.facultyID ? { facultyID: row.facultyID } : { email: row.email };
    } else {
      filter = row.email ? { email: row.email } : { name: row.name, department: row.department, section: row.section };
    }

    ops.push({ updateOne: { filter, update: { $set: row }, upsert: true } });
  }

  if (ops.length === 0) return { matched: 0, upserted: 0, modified: 0 };
  const res = await Model.bulkWrite(ops, { ordered: false });
  // Normalize result counters
  const matched = res.nMatched ?? 0;
  const upserted = Array.isArray(res.upsertedIds) ? res.upsertedIds.length : (res.upsertedCount ?? 0);
  const modified = res.nModified ?? res.modifiedCount ?? 0;
  return { matched, upserted, modified };
}

// Parse CSV buffer into rows with normalized header keys matching DOMAIN_HEADERS
function parseCSV(buffer, expected) {
  return new Promise((resolve, reject) => {
    const out = [];
    let header = null;
    const parser = parse({
      bom: true,
      trim: true,
      skip_empty_lines: true,
    });
    parser.on('readable', () => {
      let record;
      while ((record = parser.read()) !== null) {
        if (!header) {
          header = record.map(h => String(h || '').trim());
          continue;
        }
        const obj = {};
        for (let i = 0; i < header.length; i++) {
          const key = String(header[i] || '').trim();
          obj[key] = record[i] != null ? String(record[i]).trim() : '';
        }
        // Build normalized object with expected keys
        const row = {};
        for (const k of expected) {
          row[k] = obj[k] ?? obj[k.toLowerCase()] ?? obj[k.replace(/\s+/g,'')] ?? '';
        }
        out.push(row);
      }
    });
    parser.on('error', reject);
    parser.on('end', () => resolve({ header, rows: out }));
    parser.write(buffer);
    parser.end();
  });
}

// Middleware wrapper to combine multer and handler
function withUpload(handler) {
  return (req, res) => upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: err.message });
    return handler(req, res);
  });
}

const importCSV = withUpload(async (req, res) => {
  try {
    const domain = String(req.params?.domain || '').toLowerCase();
    if (!DOMAIN_HEADERS[domain]) return res.status(400).json({ success: false, message: 'Unknown domain' });
    if (!req.file?.buffer) return res.status(400).json({ success: false, message: 'CSV file required' });

    const expected = DOMAIN_HEADERS[domain];
    const { header, rows } = await parseCSV(req.file.buffer, expected);
    if (!header || header.length === 0) return res.status(400).json({ success: false, message: 'Empty CSV' });

    // Validate presence of expected headers (case-insensitive)
    const got = header.map(h => h.toLowerCase());
    const missing = expected.filter(h => !got.includes(h.toLowerCase()));
    if (missing.length) return res.status(400).json({ success: false, message: `Missing headers: ${missing.join(', ')}` });

    const r = await upsertMany(domain, rows);
    return res.json({ success: true, message: `Imported: upserted ${r.upserted}, updated ${r.modified}`, meta: r });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

const exportCSV = async (req, res) => {
  try {
    const domain = String(req.params?.domain || '').toLowerCase();
    if (!DOMAIN_HEADERS[domain]) return res.status(400).json({ success: false, message: 'Unknown domain' });

    const col =
      domain === 'academic' ? 'academic' :
      domain === 'physical' ? 'physical' :
      domain === 'faculty' ? 'faculty' : 'students';
    const Model = flexModel(col);
    const headers = DOMAIN_HEADERS[domain];

    // Pull fields consistently in header order
    const docs = await Model.find({}, null, { lean: true }).limit(50000);
    const rows = docs.map(d => headers.map(h => d[h] != null ? String(d[h]) : ''));

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${domain}.csv"`);

    const stringifier = stringify({ header: true, columns: headers });
    stringifier.pipe(res);
    for (const r of rows) stringifier.write(r);
    stringifier.end();
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = { importCSV, exportCSV };
