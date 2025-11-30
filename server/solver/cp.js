// solver/cp.js
// Backtracking CP with MRV + LCV + forward-checking and branch&bound on soft score
// Exports: async function runCP(problem, opts) -> { assignments, conflict_report, score }

const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat'];

function buildPeriods(setting) {
  const days = setting?.config?.days || 5;
  const periodsPerDay = setting?.config?.periodsPerDay ?? setting?.periodsPerDay ?? 7;
  const minutesPerPeriod = setting?.config?.minutesPerPeriod ?? setting?.minutesPerPeriod ?? 50;
  const slots = [];
  for (let d=0; d<days; d++) for (let p=1; p<=periodsPerDay; p++) slots.push({ day: DAY_NAMES[d] || `D${d+1}`, period: p, minutes: minutesPerPeriod });
  return slots;
}

function pickFeature(subject) {
  const s = ((subject?.type || '') + ' ' + (subject?.name || '')).toLowerCase();
  return s.includes('lab') ? 'lab' : 'theory';
}

function deriveEvents(problem) {
  const { data, setting } = problem;
  const sec = data.sectionRow || {};
  const minMax = setting?.config?.subjectMinMaxPeriods || setting?.subjectMinMaxPeriods || { min: 1, max: 6 };
  const labMinMax = setting?.config?.labMinMaxPeriods || setting?.labMinMaxPeriods || { min: 1, max: 3 };
  const fallbackStaff = setting?.config?.fallbackStaff || setting?.fallbackStaff || ['Staff1','Staff2'];

  const events = [];
  const subjects = data.subjects || [];
  for (const s of subjects) {
    const isLab = pickFeature(s) === 'lab';
    const want = s.loadPerWeek ?? (isLab ? labMinMax.max : minMax.max);
    for (let i=0; i<want; i++) {
      events.push({
        subjectID: s.subjectID || s._id || s.code || `SUBJ_${i}`,
        subjectName: s.name || 'Subject',
        featureNeeded: isLab ? 'lab' : 'theory',
        facultyID: s.facultyID || null,
        section: sec.section || 'A',
        size: sec.size || 0,
        fixed: s.fixed || null
      });
    }
  }
  return { events, fallbackStaff };
}

function buildRoomViews(rooms) {
  const byId = new Map();
  for (const r of (rooms||[])) {
    byId.set(r.roomID || r._id, {
      id: r.roomID || r._id, cap: r.capacity || 0, features: r.features || [], block: r.block || null, campus: r.campus || null
    });
  }
  return byId;
}

function hardOK(setting, assign, used) {
  const hard = (setting.classroom?.hard || setting.hard || {});
  const hardOn = (k)=> hard[k] !== false;

  if (hardOn('noRoomClashes')) {
    const k = `R|${assign.day}|${assign.period}|${assign.room}`;
    if (used.has(k)) return false;
  }
  if (hardOn('noFacultyOverlap') && assign.faculty) {
    const k = `F|${assign.day}|${assign.period}|${assign.faculty}`;
    if (used.has(k)) return false;
  }
  if (hardOn('noStudentsClash')) {
    const k = `S|${assign.day}|${assign.period}|${assign.section}`;
    if (used.has(k)) return false;
  }
  if (hardOn('roomCapacityFit')) {
    if ((assign.roomCap||0) < (assign.size||0)) return false;
  }
  if (hardOn('roomFeatureMatch')) {
    const need = assign.featureNeeded || 'theory';
    const hasLab = (assign.roomFeatures||[]).includes('lab');
    if (need==='lab' && !hasLab) return false;
  }
  if (hardOn('fixedPlacements') && assign.fixed) {
    if (assign.day !== assign.fixed.day || assign.period !== assign.fixed.period) return false;
    if (assign.fixed.roomID && assign.room !== assign.fixed.roomID) return false;
  }
  return true;
}

function softCost(setting, assign, prev) {
  let c = 0;
  const compW = setting?.soft?.compactness ?? setting?.classroom?.soft?.compactness ?? 10;
  if (compW>0) {
    const key = `${assign.section}|${assign.day}`;
    const last = prev.get(key) || -999;
    if (last !== -999 && Math.abs(assign.period - last) > 2) c += compW;
    prev.set(key, assign.period);
  }
  const rsW = setting?.soft?.roomStability ?? setting?.classroom?.soft?.roomStability ?? 7;
  if (rsW>0) {
    const k = assign.subjectID;
    if (!softCost._firstRoom) softCost._firstRoom = new Map();
    if (!softCost._firstRoom.has(k)) softCost._firstRoom.set(k, assign.room);
    else if (softCost._firstRoom.get(k) !== assign.room) c += rsW;
  }
  return c;
}

function mrv(domains) {
  // choose variable (index) with minimum remaining values
  let bestIdx = -1, bestSize = Infinity;
  for (let i=0;i<domains.length;i++) {
    if (!domains[i]) continue;
    const size = domains[i].length;
    if (size < bestSize) { bestSize = size; bestIdx = i; }
  }
  return bestIdx;
}

function lcvOrder(values, usageCounts) {
  // least-constraining value: prefer time-room pairs less frequently used
  return values.slice().sort((a,b)=>{
    const ua = (usageCounts.get(`${a.day}|${a.period}|${a.room}`)||0);
    const ub = (usageCounts.get(`${b.day}|${b.period}|${b.room}`)||0);
    return ua - ub;
  });
}

async function runCP(problem, opts={}) {
  const timeBudgetMs = opts.timeBudgetMs || 4000;
  const { events } = deriveEvents(problem);
  const periods = buildPeriods(problem.setting);
  const roomsById = buildRoomViews(problem.data.rooms || []);
  const start = Date.now();

  // Build initial domains for each event: all (day, period, room) compatible
  const domains = events.map(ev => {
    const vals = [];
    for (const t of periods) {
      for (const [roomID, rv] of roomsById) {
        vals.push({
          day: t.day,
          period: t.period,
          room: roomID,
          roomCap: rv.cap,
          roomFeatures: rv.features,
          roomBlock: rv.block,
          subjectID: ev.subjectID,
          section: ev.section,
          faculty: ev.facultyID || null,
          size: ev.size || 0,
          featureNeeded: ev.featureNeeded,
          fixed: ev.fixed || null
        });
      }
    }
    // If fixed, reduce domain accordingly
    if (ev.fixed) {
      return vals.filter(v => v.day===ev.fixed.day && v.period===ev.fixed.period && (!ev.fixed.roomID || v.room===ev.fixed.roomID));
    }
    return vals;
  });

  const used = new Set();
  const usageCounts = new Map();
  const best = { cost: Infinity, sol: null, hardViolations: Infinity };

  const prevMap = new Map(); // for compactness tracking

  function mark(a, add) {
    const keys = [
      `R|${a.day}|${a.period}|${a.room}`,
      a.faculty ? `F|${a.day}|${a.period}|${a.faculty}` : null,
      `S|${a.day}|${a.period}|${a.section}`
    ].filter(Boolean);
    for (const k of keys) add ? used.add(k) : used.delete(k);
    const kUse = `${a.day}|${a.period}|${a.room}`;
    usageCounts.set(kUse, (usageCounts.get(kUse)||0) + (add?1:-1));
  }

  function backtrack(assignment, domains, depth, softAcc) {
    if (Date.now() - start > timeBudgetMs) return; // time cutoff
    if (depth === events.length) {
      // complete solution: softAcc is total soft cost, no hard violations tracked here => 0
      if (softAcc < best.cost) { best.cost = softAcc; best.sol = assignment.slice(); best.hardViolations = 0; }
      return;
    }
    const idx = mrv(domains);
    if (idx === -1 || !domains[idx] || domains[idx].length===0) return;

    // LCV ordering
    const ordered = lcvOrder(domains[idx], usageCounts);

    for (const val of ordered) {
      const a = val;
      if (!hardOK(problem.setting, a, used)) continue;
      // branch&bound: optimistic soft cost
      const inc = softCost(problem.setting, a, prevMap);
      if (softAcc + inc >= best.cost) continue;

      // choose
      mark(a, true);
      assignment[idx] = a;

      // forward checking: create reduced copy of domains
      const nextDomains = domains.map((d, i) => {
        if (i === idx) return null; // already assigned
        if (!d) return null;
        // eliminate same room/faculty/section at same slot
        return d.filter(v => !(
          (v.day===a.day && v.period===a.period && v.room===a.room) ||
          (a.faculty && v.faculty===a.faculty && v.day===a.day && v.period===a.period) ||
          (v.section===a.section && v.day===a.day && v.period===a.period)
        ));
      });

      backtrack(assignment, nextDomains, depth+1, softAcc + inc);

      // undo
      mark(a, false);
      assignment[idx] = null;
    }
  }

  const assignment = Array(events.length).fill(null);
  backtrack(assignment, domains, 0, 0);

  const conflict_report = [];
  const hardViolations = best.hardViolations || 0;
  if (best.sol === null) {
    // No solution in time: return empty and a synthetic conflict entry
    conflict_report.push({ type:'hard', code:'TIME_BUDGET', message:'No solution within time budget', count:1 });
    return { assignments: [], conflict_report, score: { hardViolations: 1, softScore: 1e9 } };
  }

  return {
    assignments: best.sol.map(a => ({
      t: { day: a.day, period: a.period },
      roomID: a.room,
      roomCapacity: a.roomCap,
      roomFeatures: a.roomFeatures,
      subjectID: a.subjectID,
      facultyID: a.faculty || null,
      section: a.section
    })),
    conflict_report,
    score: { hardViolations, softScore: best.cost }
  };
}

module.exports = runCP;
