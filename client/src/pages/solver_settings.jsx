// src/pages/SolverSettings.jsx
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import '../styles/solversettings.css';
import '../styles/Home.css';

const api = axios.create({ baseURL: '/solver-settings' });

const blankClassroom = {
  name: '', description: '',
  hard: {
    noFacultyOverlap:true, noStudentsClash:true, roomFeatureMatch:true,
    roomCapacityFit:true, noRoomClashes:true, multiPeriodContinuity:true, fixedPlacements:true
  },
  preferredFacultySlots:true,
  periodsPerDay:7,
  minutesPerPeriod:50,
  timeSlots:[], // [{name:'morning',start:'09:00',end:'12:00'}]
  breaks:[],    // [{label:'Lunch',start:'12:30',end:'13:15'}]
  workloadPerFacultyPerDay:4,
  labMinMaxPeriods:{min:1,max:3},
  subjectMinMaxPeriods:{min:1,max:6},
  preferredBlocks:[],
  preferredCampuses:[],
  fallbackStaff:['Staff1','Staff2']
};

const blankExam = {
  name:'', description:'',
  hard: {
    studentNoOverlap:true, roomCapacityLayout:true, invigilatorCoverage:true,
    examWindowOnly:true, contiguousDuration:true, honorFixedPapers:true
  },
  soft: {
    examSpacing:10, dailyExamCap:8, timeOfDayPreference:5,
    roomStabilityByPaper:6, invigilatorFairness:6, minimizeChanges:9
  },
  sessions:[]
};

const blankReschedule = {
  name:'', description:'',
  keepTeacherTimes:8, keepRoomAssignments:7, keepDayOfWeek:6,
  allowMoveWithinSlot:true, freezeFixedPlacements:true, maxChanges:9999
};

export default function SolverSettings() {
  const [tab, setTab] = useState('classroom'); // classroom|exam|reschedule
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(getBlank('classroom'));
  const [editId, setEditId] = useState(null);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const endpoint = useMemo(()=> `/${tab}`, [tab]);

  const load = async () => {
    const rs = await api.get(endpoint);
    setItems(rs.data?.items || []);
  };

  useEffect(()=> {
    setEditId(null);
    setForm(getBlank(tab));
    setOwnerEmail('');
    setOwnerPassword('');
    load();
  }, [tab]);

  const onField = (path, val) => {
    setForm(prev => {
      const next = structuredClone(prev);
      const keys = path.split('.');
      let o = next;
      while (keys.length > 1) o = o[keys.shift()];
      o[keys[0]] = val;
      return next;
    });
  };

  const onList = (path, arr) => onField(path, arr);

  const mutateList = (list, i, v, path) => {
    const a = [ ...(list || []) ];
    a[i] = v;
    onList(path, a);
  };
  const appendList = (list, v, path) => onList(path, [ ...(list || []), v ]);
  const removeAt = (list, i, path) => {
    const a = [ ...(list || []) ];
    a.splice(i,1);
    onList(path, a);
  };

  const startNew = () => {
    setEditId(null);
    setForm(getBlank(tab));
  };

  const startEdit = (it) => {
    setEditId(it._id);
    setForm(it);
    setOwnerEmail('');
    setOwnerPassword('');
  };

  const save = async () => {
    if (!form.name) return alert('Name is required');
    if (!ownerEmail || !ownerPassword) return alert('Creator email and password are required');
    const payload = { ...form, ownerEmail, ownerPassword };
    const rs = editId ? await api.put(`${endpoint}/${editId}`, payload) : await api.post(endpoint, payload);
    if (!rs.data?.success) return alert(rs.data?.message || 'Save failed');
    await load();
    alert('Saved');
  };

  return (
    <div className="solver-settings">
      <aside className="solver-settings__aside">
        <div className="solver-settings__menu">
          <button className={`ss-menu__item ${tab==='classroom'?'is-active':''}`} onClick={()=>setTab('classroom')}>📚 Classroom timetable</button>
          <button className={`ss-menu__item ${tab==='exam'?'is-active':''}`} onClick={()=>setTab('exam')}>📝 Exam timetable</button>
          <button className={`ss-menu__item ${tab==='reschedule'?'is-active':''}`} onClick={()=>setTab('reschedule')}>🔄 Reschedule timetable</button>
        </div>
      </aside>

      <main className="solver-settings__main">
        <div className="ss-header">
          <h3 className="ss-title">Solver Settings • {tab}</h3>
          <div className="ss-actions">
            <button className="ss-btn" onClick={startNew}>New</button>
            <button className="ss-btn ss-btn--primary" onClick={save}>{editId ? 'Update' : 'Create'}</button>
          </div>
        </div>

        <div className="ss-surface">
          <div className="ss-grid ss-grid--two">
            <div className="ss-field">
              <label className="ss-label">Setting name</label>
              <input className="ss-input" value={form.name||''} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
            </div>
            <div className="ss-field">
              <label className="ss-label">Description</label>
              <input className="ss-input" value={form.description||''} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/>
            </div>
          </div>

          {tab==='classroom' && (
            <div className="ss-card" style={{marginTop:12}}>
              <fieldset className="ss-group">
                <legend className="ss-group__legend">Hard constraints</legend>
                <div className="ss-grid">
                  {Object.keys(form.hard||{}).map(k=>(
                    <label className="ss-check" key={k}>
                      <input type="checkbox" checked={!!form.hard[k]} onChange={e=>onField(`hard.${k}`, e.target.checked)} />
                      <span>{labelize(k)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="ss-group">
                <legend className="ss-group__legend">Time and structure</legend>
                <div className="ss-grid">
                  <div className="ss-field">
                    <label className="ss-label">Periods per day</label>
                    <input type="number" className="ss-number" min={1} value={form.periodsPerDay||1} onChange={e=>onField('periodsPerDay', Number(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Minutes per period</label>
                    <input type="number" className="ss-number" min={10} value={form.minutesPerPeriod||10} onChange={e=>onField('minutesPerPeriod', Number(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Workload per faculty/day</label>
                    <input type="number" className="ss-number" min={0} value={form.workloadPerFacultyPerDay||0} onChange={e=>onField('workloadPerFacultyPerDay', Number(e.target.value))}/>
                  </div>
                </div>

                <div className="ss-grid">
                  <div className="ss-field">
                    <label className="ss-label">Slot timing</label>
                    <div className="ss-inline">
                      <span className="ss-label" style={{opacity:.7}}>Name</span>
                      <span className="ss-label" style={{opacity:.7}}>Start</span>
                      <span className="ss-label" style={{opacity:.7}}>End</span>
                      <span />
                    </div>
                    {(form.timeSlots||[]).map((s,i)=>(
                      <div className="ss-inline" key={i}>
                        <input className="ss-input" value={s.name} onChange={e=>mutateList(form.timeSlots, i, {...s, name: e.target.value}, 'timeSlots')}/>
                        <input type="time" className="ss-time" value={s.start} onChange={e=>mutateList(form.timeSlots, i, {...s, start: e.target.value}, 'timeSlots')}/>
                        <input type="time" className="ss-time" value={s.end} onChange={e=>mutateList(form.timeSlots, i, {...s, end: e.target.value}, 'timeSlots')}/>
                        <button className="ss-btn" onClick={()=>removeAt(form.timeSlots, i, 'timeSlots')}>Remove</button>
                      </div>
                    ))}
                    <button className="ss-btn" onClick={()=>appendList(form.timeSlots,{name:'morning',start:'09:00',end:'12:00'},'timeSlots')}>Add slot</button>
                  </div>

                  <div className="ss-field">
                    <label className="ss-label">Breaks</label>
                    <div className="ss-inline">
                      <span className="ss-label" style={{opacity:.7}}>Label</span>
                      <span className="ss-label" style={{opacity:.7}}>Start</span>
                      <span className="ss-label" style={{opacity:.7}}>End</span>
                      <span />
                    </div>
                    {(form.breaks||[]).map((b,i)=>(
                      <div className="ss-inline" key={i}>
                        <input className="ss-input" value={b.label} onChange={e=>mutateList(form.breaks, i, {...b, label: e.target.value}, 'breaks')}/>
                        <input type="time" className="ss-time" value={b.start} onChange={e=>mutateList(form.breaks, i, {...b, start: e.target.value}, 'breaks')}/>
                        <input type="time" className="ss-time" value={b.end} onChange={e=>mutateList(form.breaks, i, {...b, end: e.target.value}, 'breaks')}/>
                        <button className="ss-btn" onClick={()=>removeAt(form.breaks, i, 'breaks')}>Remove</button>
                      </div>
                    ))}
                    <button className="ss-btn" onClick={()=>appendList(form.breaks,{label:'Lunch',start:'12:30',end:'13:15'},'breaks')}>Add break</button>
                  </div>
                </div>
              </fieldset>

              <fieldset className="ss-group">
                <legend className="ss-group__legend">Min/Max periods</legend>
                <div className="ss-grid ss-grid--two">
                  <div className="ss-row">
                    <div className="ss-field" style={{minWidth:120}}>
                      <label className="ss-label">Lab min</label>
                      <input type="number" className="ss-number" value={form.labMinMaxPeriods?.min||0} onChange={e=>onField('labMinMaxPeriods.min', Number(e.target.value))}/>
                    </div>
                    <div className="ss-field" style={{minWidth:120}}>
                      <label className="ss-label">Lab max</label>
                      <input type="number" className="ss-number" value={form.labMinMaxPeriods?.max||0} onChange={e=>onField('labMinMaxPeriods.max', Number(e.target.value))}/>
                    </div>
                  </div>
                  <div className="ss-row">
                    <div className="ss-field" style={{minWidth:120}}>
                      <label className="ss-label">Subject min</label>
                      <input type="number" className="ss-number" value={form.subjectMinMaxPeriods?.min||0} onChange={e=>onField('subjectMinMaxPeriods.min', Number(e.target.value))}/>
                    </div>
                    <div className="ss-field" style={{minWidth:120}}>
                      <label className="ss-label">Subject max</label>
                      <input type="number" className="ss-number" value={form.subjectMinMaxPeriods?.max||0} onChange={e=>onField('subjectMinMaxPeriods.max', Number(e.target.value))}/>
                    </div>
                  </div>
                </div>
              </fieldset>

              <fieldset className="ss-group">
                <legend className="ss-group__legend">Preferences</legend>
                <div className="ss-grid">
                  <label className="ss-check">
                    <input type="checkbox" checked={!!form.preferredFacultySlots} onChange={e=>onField('preferredFacultySlots', e.target.checked)} />
                    <span>Preferred faculty slots</span>
                  </label>
                  <div className="ss-field">
                    <label className="ss-label">Preferred blocks (comma)</label>
                    <input className="ss-input" value={(form.preferredBlocks||[]).join(',')} onChange={e=>onField('preferredBlocks', toList(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Preferred campuses (comma)</label>
                    <input className="ss-input" value={(form.preferredCampuses||[]).join(',')} onChange={e=>onField('preferredCampuses', toList(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Fallback staff labels (comma)</label>
                    <input className="ss-input" value={(form.fallbackStaff||[]).join(',')} onChange={e=>onField('fallbackStaff', toList(e.target.value))}/>
                  </div>
                </div>
              </fieldset>
            </div>
          )}

          {tab==='exam' && (
            <div className="ss-card" style={{marginTop:12}}>
              <fieldset className="ss-group">
                <legend className="ss-group__legend">Hard constraints</legend>
                <div className="ss-grid">
                  {Object.keys(form.hard||{}).map(k=>(
                    <label className="ss-check" key={k}>
                      <input type="checkbox" checked={!!form.hard[k]} onChange={e=>onField(`hard.${k}`, e.target.checked)} />
                      <span>{labelize(k)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="ss-group">
                <legend className="ss-group__legend">Soft constraints</legend>
                <div className="ss-grid">
                  {Object.entries(form.soft||{}).map(([k,v])=>(
                    <div className="ss-field" key={k}>
                      <label className="ss-label">{labelize(k)}</label>
                      <input type="number" className="ss-number" min={0} max={20} value={v||0} onChange={e=>onField(`soft.${k}`, Number(e.target.value))}/>
                    </div>
                  ))}
                </div>
              </fieldset>

              <fieldset className="ss-group">
                <legend className="ss-group__legend">Exam sessions</legend>
                <div className="ss-field">
                  <div className="ss-inline">
                    <span className="ss-label" style={{opacity:.7}}>Name</span>
                    <span className="ss-label" style={{opacity:.7}}>Start</span>
                    <span className="ss-label" style={{opacity:.7}}>End</span>
                    <span />
                  </div>
                  {(form.sessions||[]).map((s,i)=>(
                    <div className="ss-inline" key={i}>
                      <input className="ss-input" value={s.name} onChange={e=>mutateList(form.sessions,i,{...s,name:e.target.value},'sessions')}/>
                      <input type="time" className="ss-time" value={s.start} onChange={e=>mutateList(form.sessions,i,{...s,start:e.target.value},'sessions')}/>
                      <input type="time" className="ss-time" value={s.end} onChange={e=>mutateList(form.sessions,i,{...s,end:e.target.value},'sessions')}/>
                      <button className="ss-btn" onClick={()=>removeAt(form.sessions,i,'sessions')}>Remove</button>
                    </div>
                  ))}
                  <button className="ss-btn" onClick={()=>appendList(form.sessions,{name:'morning',start:'09:30',end:'12:30'},'sessions')}>Add session</button>
                </div>
              </fieldset>
            </div>
          )}

          {tab==='reschedule' && (
            <div className="ss-card" style={{marginTop:12}}>
              <fieldset className="ss-group">
                <legend className="ss-group__legend">Reschedule preferences</legend>
                <div className="ss-grid ss-grid--two">
                  <div className="ss-field">
                    <label className="ss-label">Keep teacher times</label>
                    <input type="number" className="ss-number" min={0} max={20} value={form.keepTeacherTimes||0} onChange={e=>onField('keepTeacherTimes', Number(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Keep room assignments</label>
                    <input type="number" className="ss-number" min={0} max={20} value={form.keepRoomAssignments||0} onChange={e=>onField('keepRoomAssignments', Number(e.target.value))}/>
                  </div>
                  <div className="ss-field">
                    <label className="ss-label">Keep day-of-week</label>
                    <input type="number" className="ss-number" min={0} max={20} value={form.keepDayOfWeek||0} onChange={e=>onField('keepDayOfWeek', Number(e.target.value))}/>
                  </div>
                  <label className="ss-check">
                    <input type="checkbox" checked={!!form.allowMoveWithinSlot} onChange={e=>onField('allowMoveWithinSlot', e.target.checked)} />
                    <span>Allow move within slot</span>
                  </label>
                  <label className="ss-check">
                    <input type="checkbox" checked={!!form.freezeFixedPlacements} onChange={e=>onField('freezeFixedPlacements', e.target.checked)} />
                    <span>Freeze fixed placements</span>
                  </label>
                  <div className="ss-field">
                    <label className="ss-label">Max changes</label>
                    <input type="number" className="ss-number" min={0} value={form.maxChanges||0} onChange={e=>onField('maxChanges', Number(e.target.value))}/>
                  </div>
                </div>
              </fieldset>
            </div>
          )}
        </div>

        <div className="ss-card">
          <div className="ss-grid ss-grid--two">
            <div className="ss-field">
              <label className="ss-label">Creator email</label>
              <input className="ss-input" value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)} />
            </div>
            <div className="ss-field">
              <label className="ss-label">Creator password</label>
              <input type="password" className="ss-input" value={ownerPassword} onChange={e=>setOwnerPassword(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="ss-card">
          <h4 style={{margin:'0 0 10px'}}>Saved {tab} settings</h4>
          <div className="ss-list">
            {(items||[]).map(it=>(
              <div className="ss-card" key={it._id} style={{padding:12}}>
                <div className="ss-row" style={{justifyContent:'space-between', alignItems:'center'}}>
                  <div>
                    <div style={{fontWeight:700}}>{it.name}</div>
                    <div style={{opacity:.7, fontSize:'.9rem'}}>{new Date(it.updatedAt).toLocaleString()}</div>
                  </div>
                  <button className="ss-btn" onClick={()=>startEdit(it)}>Edit</button>
                </div>
                <div style={{marginTop:6, opacity:.9}}>{it.description}</div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

function getBlank(tab) {
  if (tab==='classroom') return structuredClone(blankClassroom);
  if (tab==='exam') return structuredClone(blankExam);
  return structuredClone(blankReschedule);
}

function toList(v){ return v.split(',').map(s=>s.trim()).filter(Boolean); }
function labelize(k){ return k.replace(/([A-Z])/g,' $1').replace(/\b\w/g, s=>s.toUpperCase()); }
