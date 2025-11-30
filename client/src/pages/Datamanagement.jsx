// src/pages/DataManagement.jsx
import React, { useEffect, useState, useMemo, useContext } from 'react';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import { useNavigate } from 'react-router-dom';

function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem('theme');
    if (stored) return stored;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggle = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));
  return { theme, toggle };
}
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="toggle" onClick={toggle} aria-label="Toggle theme" title="Toggle theme" style={{outline:"none"}}>
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}

const TABS = [
  { key: 'faculty', label: 'Faculty' },
  { key: 'students', label: 'Students' },
  { key: 'physical', label: 'Rooms' },
  { key: 'academic', label: 'Courses (Academic)' },
];

function Banner({ msg }) {
  if (!msg?.text) return null;
  const cls = msg.type === 'error' ? 'banner error' : 'banner success';
  return <div className={cls}>{msg.text}</div>;
}

export default function DataManagement() {
  const { backendurl } = useContext(AppContent);
  const [tab, setTab] = useState('faculty');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate()

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
          const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  useEffect(() => {
    axios.defaults.withCredentials = true;
  }, []);

  // Faculty form state
  const [fac, setFac] = useState({
    name: '',
    email: '',
    phoneno: '',
    facultyID: '',
    department: '',
    preferred_subjects: '',
    preferred_timing: '',
    qualification: '',
    role: '',
  });

  // Students form state
  const [stu, setStu] = useState({
    name: '',
    email: '',
    phoneno: '',
    department: '',
    course: '',
    specialisation: '',
    section: '',
    slot: '',
    enrollment_year: '',
    studentID: '',
    elective_subject:''
  });

  // Rooms (physical) form state
  const [room, setRoom] = useState({
    campus: '',
    block: '',
    floor: '',
    room: '',
    roomID: '',
    lab_or_theory: '',
    room_capacity: '',
    subjects_can_taken:''
  });

  // Academic (courses/offerings mapping) form state
  const [acad, setAcad] = useState({
    department: '',
    course: '',
    specialisation: '',
    semester: '',
    subject: '',
    subjectID: '',
    lab_or_theory:'',
    credit_score:'',
    hours:''
  });


  const resetCurrent = () => {
    if (tab === 'faculty') {
      setFac({
        name: '',
        email: '',
        phoneno: '',
        facultyID: '',
        department: '',
        preferred_subjects: '',
        preferred_timing: '',
        qualification: '',
        role: '',
      });
    } else if (tab === 'students') {
      setStu({
        name: '',
        email: '',
        phoneno: '',
        department: '',
        course: '',
        specialisation: '',
        section: '',
        slot: '',
        enrollment_year: '',
        studentID: '',
        elective_subject:''

      });
    } else if (tab === 'physical') {
      setRoom({
        campus: '',
        block: '',
        floor: '',
        room: '',
        roomID: '',
        lab_or_theory: '',
        room_capacity: '',
        subjects_can_taken:''
      });
    } else if (tab === 'academic') {
      setAcad({
        department: '',
        course: '',
        specialisation: '',
        semester: '',
        subject: '',
        subjectID: '',
        lab_or_theory:'',
        credit_score:'',
        hours:''
      });
     
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setLoading(true);
    try {
      let payload = {};
      if (tab === 'faculty') {
        payload = {
          name: fac.name.trim(),
          email: fac.email.trim(),
          phoneno: fac.phoneno.trim(),
          facultyID: fac.facultyID.trim(), // natural key
          department: fac.department.trim(),
          preferred_subjects: fac.preferred_subjects
            ? fac.preferred_subjects.split('|').map(s => s.trim()).filter(Boolean)
            : [],
          preferred_timing: fac.preferred_timing
            ? fac.preferred_timing.split('|').map(s => s.trim()).filter(Boolean)
            : [],
          qualification: fac.qualification.trim(),
          role: fac.role.trim(),

        };
      } else if (tab === 'students') {
        payload = {
          name: stu.name.trim(),
          email: stu.email.trim(),
          phoneno: stu.phoneno.trim(),
          department: stu.department.trim(),
          course: stu.course.trim(),
          specialisation: stu.specialisation.trim(),
          section: stu.section.trim(),
          slot: stu.slot.trim(),
          enrollment_year: String(stu.enrollment_year || '').trim(),
          studentID: stu.studentID.trim(), // natural key
          elective_subject: stu.elective_subject.trim(),
        };
      } else if (tab === 'physical') {
        payload = {
          campus: room.campus.trim(),
          block: room.block.trim(),
          floor: room.floor.trim(),
          room: room.room.trim(),
          roomID: room.roomID.trim(), // natural key
          lab_or_theory: room.lab_or_theory.trim(),
          room_capacity: String(room.room_capacity || '').trim(),
          subjects_can_taken: room.subjects_can_taken
            ? room.subjects_can_taken.split('|').map(s => s.trim()).filter(Boolean)
            : [],

        };
      } else if (tab === 'academic') {
        payload = {
          department: acad.department.trim(),
          course: acad.course.trim(),
          specialisation: acad.specialisation.trim(),
          semester: String(acad.semester || '').trim(),
          subject: acad.subject.trim(),
          subjectID: acad.subjectID.trim(), // natural key for merge
          lab_or_theory: acad.lab_or_theory.trim(),
          credit_score: String(acad.credit_score || '').trim(),
          hours: String(acad.hours || '').trim(),
        };
      } 

      // Upsert into selected collection
      const { data } = await axios.post(`${backendurl}/admin/data/${tab}`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      if (data?.success) {
        setMsg({ type: 'success', text: 'Saved successfully (merged with existing data if present)' });
        resetCurrent();
      } else {
        setMsg({ type: 'error', text: data?.message || 'Save failed' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const field = (label, value, onChange, type = 'text', placeholder = '') => (
    <div className="form-control">
      <label>{label}</label>
      <input
        className="glow-input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <div className="home">
      <header className="topbar">
        <div className="brand" onClick={() => navigate('/')}>
          <span className="brand__dot" />
          <span className="brand__name">Smart Timetable</span>
        </div>
        <nav className="topnav">
           <div className="pill">{weekday}</div>
          <div className="pill">{dateStr}</div>
          <ThemeToggle />
          <button className="glow-btn" onClick={() => navigate('/admin-interface')} type="button">Dashboard</button>
        </nav>
      </header>
      <div className="container" style={{ marginTop: 16 }}>
        <div className="card glow-surface" style={{ padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>Data Management</h3>
          <p style={{ marginTop: 4, opacity: 0.8 }}>
            Add new records to existing collections; entries merge by natural keys like facultyID, studentID, roomID, subjectID, and timeslotID.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {TABS.map(t => (
              <button
                key={t.key}
                className={`glow-btn ${tab === t.key ? 'glow-primary' : ''}`}
                onClick={() => { setTab(t.key); setMsg({ type: '', text: '' }); }}
                style={{ padding: '8px 12px' }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 16 }}>
            <Banner msg={msg} />
          </div>

          <form onSubmit={onSubmit} className="login-card" style={{ marginTop: 10 }}>
            {tab === 'faculty' && (
              <>
                {field('Name', fac.name, v => setFac({ ...fac, name: v }), 'text', 'Full name')}
                {field('Email', fac.email, v => setFac({ ...fac, email: v }), 'email', 'name@institute.edu')}
                {field('Phone', fac.phoneno, v => setFac({ ...fac, phoneno: v }), 'text', '10-digit')}
                {field('Faculty ID', fac.facultyID, v => setFac({ ...fac, facultyID: v }), 'text', 'FAC1234')}
                {field('Department', fac.department, v => setFac({ ...fac, department: v }))}
                {field('Subjects Can Teach (A|B|C)', fac.preferred_subjects, v => setFac({ ...fac, preferred_subjects: v }))}
                {field('Preferred Timing (A|B|C)', fac.preferred_timing, v => setFac({ ...fac, preferred_timing: v }))}
                {field('Qualification', fac.qualification, v => setFac({ ...fac, qualification: v }))}
                {field('Role', fac.role, v => setFac({ ...fac, role: v }))}

              </>
            )}

            {tab === 'students' && (
              <>
                {field('Name', stu.name, v => setStu({ ...stu, name: v }))}
                {field('Email', stu.email, v => setStu({ ...stu, email: v }), 'email')}
                {field('Phone', stu.phoneno, v => setStu({ ...stu, phoneno: v }))}
                {field('Department', stu.department, v => setStu({ ...stu, department: v }))}
                {field('Course', stu.course, v => setStu({ ...stu, course: v }))}
                {field('Specialisation', stu.specialisation, v => setStu({ ...stu, specialisation: v }))}
                {field('Section', stu.section, v => setStu({ ...stu, section: v }))}
                {field('Slot', stu.slot, v => setStu({ ...stu, slot: v }))}
                {field('Enrollment Year', stu.enrollment_year, v => setStu({ ...stu, enrollment_year: v }), 'number')}
                {field('Student ID', stu.studentID, v => setStu({ ...stu, studentID: v }), 'text', 'STU1234')}
                {field('Elective Subject', stu.elective_subject, v => setStu({ ...stu, elective_subject: v }))}

              </>
            )}

            {tab === 'physical' && (
              <>
                {field('Campus', room.campus, v => setRoom({ ...room, campus: v }))}
                {field('Block', room.block, v => setRoom({ ...room, block: v }))}
                {field('Floor', room.floor, v => setRoom({ ...room, floor: v }))}
                {field('Room', room.room, v => setRoom({ ...room, room: v }))}
                {field('Room ID', room.roomID, v => setRoom({ ...room, roomID: v }), 'text', 'RM-101')}
                {field('Theory or Lab', room.lab_or_theory, v => setRoom({ ...room, lab_or_theory: v }), 'text', 'theory/lab')}
                {field('Room Capacity', room.room_capacity, v => setRoom({ ...room, room_capacity: v }), 'number')}
                {field('Subjects Can Be Taken (A|B|C)', room.subjects_can_taken, v => setRoom({ ...room, subjects_can_taken: v }))}

              </>
            )}

            {tab === 'academic' && (
              <>
                {field('Departments', acad.department, v => setAcad({ ...acad, department: v }))}
                {field('Course', acad.course, v => setAcad({ ...acad, course: v }))}
                {field('Specialisation', acad.specialisation, v => setAcad({ ...acad, specialisation: v }))}
                {field('Semester', acad.semester, v => setAcad({ ...acad, semester: v }), 'number')}
                {field('Subject', acad.subject, v => setAcad({ ...acad, subject: v }))}
                {field('Subject ID', acad.subjectID, v => setAcad({ ...acad, subjectID: v }), 'text', 'SUBJ-101')}
                {field('Theory or Lab', acad.lab_or_theory, v => setAcad({ ...acad, lab_or_theory: v }), 'text', 'theory/lab')}
                {field('Credit Score', acad.credit_score, v => setAcad({ ...acad, credit_score: v }), 'number')}
                {field('Hours', acad.hours, v => setAcad({ ...acad, hours: v }), 'number')}

              </>
            )}

            

            <button type="submit" className="submit glow-primary" disabled={loading}>
              {loading ? 'Saving…' : 'Save'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}


