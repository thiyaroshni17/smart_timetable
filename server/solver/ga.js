// solver/ga.js
// Genetic Algorithm for timetable generation (classroom-first; works for exam with minor tweaks)
// Exports: async function runGA(problem, opts) -> { assignments, conflict_report, score }

const DAY_NAMES = ['Mon','Tue','Wed','Thu','Fri','Sat'];

function pickFeature(subject) {
  // naive: if subject.name or subject.type carries 'lab', treat as lab
  const s = ((subject?.type || '') + ' ' + (subject?.name || '')).toLowerCase();
  return s.includes('lab') ? 'lab' : 'theory';
}

function buildPeriods(setting) {
  const days = setting?.config?.days || 5; // default Mon-Fri
  const periodsPerDay = setting?.config?.periodsPerDay ?? setting?.periodsPerDay ?? 7;
  const minutesPerPeriod = setting?.config?.minutesPerPeriod ?? setting?.minutesPerPeriod ?? 50;
  const slots = [];
  for (let d = 0; d < days; d++) {
    for (let p = 1; p <= periodsPerDay; p++) {
      slots.push({ day: DAY_NAMES[d] || `D${d+1}`, period: p, minutes: minutesPerPeriod });
    }
  }
  return slots;
}

function buildDomain(problem) {
  const { setting, data } = problem;
  const periods = buildPeriods(setting);
  // Filter rooms by preferred campuses/blocks if present
  const preferredCampuses = setting?.config?.preferredCampuses || setting?.preferredCampuses || [];
  const preferredBlocks = setting?.config?.preferredBlocks || setting?.preferredBlocks || [];
  const rooms = (data.rooms || []).filter(r => {
    const okCampus = preferredCampuses.length ? preferredCampuses.includes((r.campus || '').trim()) : true;
    const okBlock  = preferredBlocks.length ? preferredBlocks.includes((r.block || '').trim()) : true;
    return okCampus && okBlock;
  });
  // Cartesian timeslot x room domain for placements
  const domain = [];
  for (const t of periods) for (const r of rooms) domain.push({ t, r });
  return { periods, rooms, domain };
}

function deriveEvents(problem) {
  const { data, setting } = problem;
  const sec = data.sectionRow || {};
  // Expect data.subjects entries with fields: subjectID, name, loadPerWeek or similar
  // Fallback to solver setting min/max caps if absent
  const minMax = setting?.config?.subjectMinMaxPeriods || setting?.subjectMinMaxPeriods || { min: 1, max: 6 };
  const labMinMax = setting?.config?.labMinMaxPeriods || setting?.labMinMaxPeriods || { min: 1, max: 3 };
  const fallbackStaff = setting?.config?.fallbackStaff || setting?.fallbackStaff || ['Staff1','Staff2'];
  const events = [];
  const subjects = data.subjects || [];
  for (const s of subjects) {
    const isLab = pickFeature(s) === 'lab';
    const want = s.loadPerWeek ?? (isLab ? labMinMax.max : minMax.max);
    const teacherID = s.facultyID || s.teacherID || null;
    for (let i = 0; i < want; i++) {
      events.push({
        subjectID: s.subjectID || s._id || s.code || `SUBJ_${i}`,
        subjectName: s.name || s.title || 'Subject',
        featureNeeded: isLab ? 'lab' : 'theory',
        facultyID: teacherID || null,       // null => will use fallback later
        section: sec.section || sec.name || 'A',
        size: sec.size || sec.strength || 0,
        fixed: s.fixed || null              // { day, period, roomID } when given
      });
    }
  }
  // If no faculty, tag fallback label later during feasibility checks
  return { events, fallbackStaff };
}

function checkHard(problem, assignment, taken, meta) {
  const { setting } = problem;
  const hard = (setting.classroom?.hard || setting.hard || {});
  const hardOn = (k) => hard[k] !== false; // default true

  let code = null, msg = null;

  // No room clashes
  if (hardOn('noRoomClashes')) {
    const key = `${assignment.t.day}|${assignment.t.period}|ROOM:${assignment.roomID}`;
    if (taken.rooms.has(key)) { code='NO_ROOM_CLASHES'; msg='Two classes in same room and slot'; }
    if (code) return { code, message: msg };
  }

  // Room capacity
  if (hardOn('roomCapacityFit')) {
    if ((assignment.roomCapacity || 0) < (assignment.size || 0)) {
      return { code:'ROOM_CAPACITY_FIT', message:'Room capacity below section size' };
    }
  }

  // Room feature match
  if (hardOn('roomFeatureMatch')) {
    const need = assignment.featureNeeded || 'theory';
    const has = assignment.roomFeatures || [];
    const ok = need === 'theory' ? true : has.includes('lab');
    if (!ok) return { code:'ROOM_FEATURE_MATCH', message:'Required lab not available' };
  }

  // No faculty overlap
  if (hardOn('noFacultyOverlap')) {
    if (assignment.facultyID) {
      const k = `${assignment.t.day}|${assignment.t.period}|TEACH:${assignment.facultyID}`;
      if (taken.faculty.has(k)) return { code:'NO_FACULTY_OVERLAP', message:'Teacher double-booked' };
    }
  }

  // No students clash
  if (hardOn('noStudentsClash')) {
    const k = `${assignment.t.day}|${assignment.t.period}|SECT:${assignment.section}`;
    if (taken.sections.has(k)) return { code:'NO_STUDENTS_CLASH', message:'Section double-booked' };
  }

  // Fixed placements
  if (hardOn('fixedPlacements') && assignment.fixed) {
    if (assignment.t.day !== assignment.fixed.day || assignment.t.period !== assignment.fixed.period) {
      return { code:'FIXED_PLACEMENTS', message:'Fixed placement not honored' };
    }
    if (assignment.fixed.roomID && assignment.roomID !== assignment.fixed.roomID) {
      return { code:'FIXED_PLACEMENTS', message:'Fixed room not honored' };
    }
  }

  // Multi-period continuity (simple: if event has fixed duration > 1, ensure consecutive periods; here assume 1)
  // Extend here if your events carry duration > 1

  return null;
}

function softPenalty(problem, assignment, lastSeen) {
  const { setting } = problem;
  let penalty = 0;

  // Compactness for section: penalize isolated periods
  const compW = setting?.soft?.compactness ?? setting?.classroom?.soft?.compactness ?? 10;
  if (compW > 0) {
    const keyDay = `${assignment.section}|${assignment.t.day}`;
    const prevP = (lastSeen.get(keyDay) || -999);
    if (prevP !== -999 && Math.abs(prevP - assignment.t.period) > 2) penalty += compW;
    lastSeen.set(keyDay, assignment.t.period);
  }

  // Room stability for subject
  const rsW = setting?.soft?.roomStability ?? setting?.classroom?.soft?.roomStability ?? 7;
  if (rsW > 0) {
    const k = `${assignment.subjectID}`;
    const firstRoom = (softPenalty._firstRoom || (softPenalty._firstRoom = new Map()));
    if (!firstRoom.has(k)) firstRoom.set(k, assignment.roomID);
    else if (firstRoom.get(k) !== assignment.roomID) penalty += rsW;
  }

  // Reduce travel for teacher (if room building differs too much)
  const rtW = setting?.soft?.reduceTravel ?? setting?.classroom?.soft?.reduceTravel ?? 8;
  if (rtW > 0 && assignment.facultyID && assignment.roomBlock && assignment.prevRoomBlock) {
    if (assignment.roomBlock !== assignment.prevRoomBlock) penalty += rtW;
  }

  return penalty;
}

function fitness(problem, chromosome, meta) {
  // meta carries cached maps: roomsById, teachersById, sectionsByKey, etc.
  const taken = { rooms: new Set(), faculty: new Set(), sections: new Set() };
  const lastSeen = new Map();
  const conflicts = new Map(); // code -> count
  let soft = 0;

  for (const gene of chromosome) {
    const chk = checkHard(problem, gene, taken, meta);
    if (chk) {
      conflicts.set(chk.code, (conflicts.get(chk.code) || 0) + 1);
      // large penalty for hard violations
      soft += 100000; // effectively infeasible compared to soft
      continue;
    }
    // mark occupancy
    taken.rooms.add(`${gene.t.day}|${gene.t.period}|ROOM:${gene.roomID}`);
    if (gene.facultyID)
      taken.faculty.add(`${gene.t.day}|${gene.t.period}|TEACH:${gene.facultyID}`);
    taken.sections.add(`${gene.t.day}|${gene.t.period}|SECT:${gene.section}`);

    // soft penalties
    soft += softPenalty(problem, gene, lastSeen);
  }
  return { conflicts, soft };
}

function tournament(pop, k, scores) {
  let best = -1, bestIdx = -1;
  for (let i=0;i<k;i++){
    const idx = Math.floor(Math.random()*pop.length);
    const sc = scores[idx];
    if (bestIdx===-1 || sc.soft < best) { best = sc.soft; bestIdx = idx; }
  }
  return JSON.parse(JSON.stringify(pop[bestIdx]));
}

function crossover(a, b) {
  const point = Math.floor(Math.random()*a.length);
  const child1 = a.slice(0,point).concat(b.slice(point));
  const child2 = b.slice(0,point).concat(a.slice(point));
  return [child1, child2];
}

function mutate(chrom, domain, pm=0.05) {
  for (let i=0;i<chrom.length;i++){
    if (Math.random()<pm){
      const d = domain[Math.floor(Math.random()*domain.length)];
      chrom[i] = { ...chrom[i], t: d.t, roomID: d.r.roomID || d.r._id, roomCapacity: d.r.capacity, roomFeatures: d.r.features||[], roomBlock: d.r.block || null };
    }
  }
  return chrom;
}

function seedChromosome(problem, events, domain, facultyIndex) {
  const chrom = [];
  for (const ev of events) {
    const d = domain[Math.floor(Math.random()*domain.length)];
    const fac = ev.facultyID || facultyIndex.get(ev.subjectID) || null;
    chrom.push({
      subjectID: ev.subjectID, subjectName: ev.subjectName, section: ev.section, size: ev.size,
      featureNeeded: ev.featureNeeded, facultyID: fac, fixed: ev.fixed||null,
      t: ev.fixed ? { day: ev.fixed.day, period: ev.fixed.period } : d.t,
      roomID: ev.fixed?.roomID || d.r.roomID || d.r._id,
      roomCapacity: d.r.capacity, roomFeatures: d.r.features || [], roomBlock: d.r.block || null
    });
  }
  return chrom;
}

function buildFacultyIndex(data, fallbackStaff) {
  const bySubject = new Map();
  for (const s of (data.subjects||[])) {
    if (s.facultyID) bySubject.set(s.subjectID||s._id||s.code, s.facultyID);
    else bySubject.set(s.subjectID||s._id||s.code, fallbackStaff[0] || 'Staff1');
  }
  return bySubject;
}

async function runGA(problem, opts={}) {
  const popSize = opts.popSize || 40;
  const gens = opts.generations || 120;
  const tourK = opts.tournamentK || 3;
  const pm = opts.mutationProb || 0.08;

  const { events, fallbackStaff } = deriveEvents(problem);
  const { domain } = buildDomain(problem);
  const facultyIndex = buildFacultyIndex(problem.data, fallbackStaff);

  // init population
  let population = Array.from({length: popSize}, () => seedChromosome(problem, events, domain, facultyIndex));
  let best = null, bestScore = null;

  for (let g=0; g<gens; g++){
    const scores = population.map(ch => fitness(problem, ch, {}));
    // track best
    for (let i=0;i<population.length;i++) {
      const sc = scores[i];
      if (!bestScore || sc.soft < bestScore.soft) { best = JSON.parse(JSON.stringify(population[i])); bestScore = sc; }
    }
    // early exit if no hard violations (none of the conflict keys are from hard codes)
    if ([...bestScore.conflicts.values()].reduce((a,b)=>a+b,0)===0 && bestScore.soft<50) break;

    // selection + genetic ops
    const next = [];
    while (next.length < popSize) {
      const p1 = tournament(population, tourK, scores);
      const p2 = tournament(population, tourK, scores);
      const [c1, c2] = crossover(p1, p2);
      next.push(mutate(c1, domain, pm), mutate(c2, domain, pm));
    }
    population = next.slice(0,popSize);
  }

  // finalize conflicts
  const finalScores = fitness(problem, best, {});
  const conflict_report = [...finalScores.conflicts.entries()].map(([code,count])=>({
    type: code.startsWith('NO_') || code.includes('FIXED') || code.includes('ROOM_') ? 'hard' : 'soft',
    code, message: code.replace(/_/g,' '), count
  }));

  return {
    assignments: best,
    conflict_report,
    score: { hardViolations: conflict_report.filter(c=>c.type==='hard').reduce((a,c)=>a+c.count,0), softScore: finalScores.soft }
  };
}

module.exports = runGA;
