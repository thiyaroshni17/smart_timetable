// frontend/src/pages/GenerateTimetable.jsx
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

export default function GenerateTimetable() {
  const [scope, setScope] = useState('classroom'); // classroom|exam|reschedule
  const [algorithm, setAlgorithm] = useState('GA'); // GA|CP
  const [form, setForm] = useState({
    department:'', course:'', specialisation:'', section:'', slot:''
  });
  const [settings, setSettings] = useState([]);
  const [solverSettingId, setSolverSettingId] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [result, setResult] = useState(null);
  const api = useMemo(()=> axios.create({ baseURL:'/timetable' }),[]);

  const loadSettings = async ()=>{
    const base = '/solver-settings';
    const rs = await axios.get(`${base}/${scope}`);
    setSettings(rs.data?.items || []);
    setSolverSettingId('');
  };
  useEffect(()=>{ loadSettings(); },[scope]);

  const onChange = e => setForm(s=>({ ...s, [e.target.name]: e.target.value }));

  const generate = async ()=>{
    if (!solverSettingId) return alert('Select a solver setting');
    if (!ownerEmail || !ownerPassword) return alert('Creator email/password required');
    const payload = {
      scope, algorithm, ...form, solverSettingId, ownerEmail, ownerPassword
    };
    const rs = await api.post('/generate', payload);
    if (!rs.data?.success) return alert(rs.data?.message || 'Failed');
    setResult(rs.data);
  };

  return (
    <div className="panel">
      <h3>Generate Timetable</h3>

      <div className="row" style={{gap:10}}>
        <label>Mode
          <select value={scope} onChange={e=>setScope(e.target.value)}>
            <option value="classroom">Classroom</option>
            <option value="exam">Exam</option>
            <option value="reschedule">Reschedule</option>
          </select>
        </label>
        <label>Algorithm
          <select value={algorithm} onChange={e=>setAlgorithm(e.target.value)}>
            <option value="GA">Genetic Algorithm</option>
            <option value="CP">Constraint Programming</option>
          </select>
        </label>
        <label>Solver setting
          <select value={solverSettingId} onChange={e=>setSolverSettingId(e.target.value)}>
            <option value="">Select…</option>
            {settings.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        </label>
      </div>

      <div className="grid" style={{marginTop:10}}>
        <label>Department<input name="department" value={form.department} onChange={onChange} /></label>
        <label>Course<input name="course" value={form.course} onChange={onChange} /></label>
        <label>Specialisation<input name="specialisation" value={form.specialisation} onChange={onChange} /></label>
        <label>Section<input name="section" value={form.section} onChange={onChange} /></label>
        <label>Slot<input name="slot" value={form.slot} onChange={onChange} placeholder="morning/afternoon/general" /></label>
      </div>

      <div className="row" style={{gap:10, marginTop:10}}>
        <input placeholder="Creator email" value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)} />
        <input placeholder="Creator password" type="password" value={ownerPassword} onChange={e=>setOwnerPassword(e.target.value)} />
        <button onClick={generate}>Generate</button>
      </div>

      {result && (
        <div className="card" style={{marginTop:14}}>
          <h4>Generation result</h4>
          <div>Timetable ID: {result.timetableId || '-'}</div>
          <div>Score: hard={result.score?.hardViolations} soft={result.score?.softScore}</div>
          <details style={{marginTop:8}}>
            <summary>Conflicts</summary>
            <pre>{JSON.stringify(result.conflicts, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
