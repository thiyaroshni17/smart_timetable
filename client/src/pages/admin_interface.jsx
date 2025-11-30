// src/pages/AdminInterface.jsx
import React, { useMemo, useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/admininterface.css';

/* Theme */
function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem('theme');
    if (stored) return stored;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);
  const toggle = () => setTheme(t => (t === 'dark' ? 'light' : 'dark'));
  return { theme, toggle };
}
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="profile-btn" onClick={toggle} title="Profile theme toggle">
      {theme === 'dark' ? '🌙' : '☀️'}
    </button>
  );
}

/* Menu with specified icons */
const menuConfigBase = [
  { key: 'generate',       label: 'Generate Timetable',       icon: '🧮', to: '/admin/generate' },
  { key: 'view',           label: 'View Timetable',           icon: '📅', to: '/admin/view' },
  { key: 'examscheduler',  label: 'Examination Scheduler',    icon: '📝', to: '/admin/examscheduler' },
  { key: 'examtimetable',  label: 'Examination Timetable',    icon: '📚', to: '/admin/examtimetable' },
  { key: 'to do list',     label: 'To-do List',               icon: '✅', to: '/admin/todolist' },
  { key: 'task',           label: 'Task Assignment',          icon: '📌', to: '/admin/task' },
  { key: 'event',           label: 'Event Announcement',          icon: '📣', to: '/admin/event' },
  { key: 'reschedule',     label: 'Reschedule Timetable',     icon: '🔄', to: '/admin/reschedule' },
  { key: 'Data',           label: 'Data Management',          icon: '🗂️', to: '/admin/datamanagement' },
  { key: 'solver',         label: 'Solver Settings',          icon: '⚙️', to: '/admin/solver' },
  { key: 'conflicts',      label: 'Conflict Reports',         icon: '🚧', to: '/admin/conflicts' },
  { key: 'history',        label: 'History & Logs',           icon: '🧾', to: '/admin/history' },
  { key: 'users',          label: 'User Management',          icon: '👥', to: '/admin/users' },
  { key: 'io',             label: 'Import/Export',            icon: '⤓', to: '/admin/io' },
];

/* Role/Access matrix */
const MATRIX = {
  superadmin: {
    full: [
      'generate','view','examscheduler','examtimetable','to do list','task','event','reschedule',
      'Data','solver','conflicts','history','users','io'
    ],
    read_write: [
      'generate','view','examscheduler','examtimetable','to do list','task','event','reschedule',
      'solver','conflicts','history','io'
    ],
    read_only: [
      'view','examtimetable','to do list','event','task','conflicts','history','io'
    ],
    restricted: []
  },
  department_admin: {
    full: [
      'generate','view','examscheduler','examtimetable','to do list','event','task','reschedule',
      'Data','solver','conflicts','history','io'
    ],
    read_write: [
      'generate','view','examscheduler','examtimetable','to do list','task','event','reschedule',
      'solver','conflicts','history','io'
    ],
    read_only: [
      'view','examtimetable','to do list','event','conflicts','history','io'
    ],
    restricted: []
  },
  exam_admin: {
    full: [
      'examscheduler','examtimetable','to do list','event','task','reschedule',
      'Data','solver','conflicts','history','io'
    ],
    read_write: [
      'examscheduler','examtimetable','to do list','task','event','reschedule',
      'solver','conflicts','history','io'
    ],
    read_only: [
      'examtimetable','to do list','conflicts','task','event','history','io'
    ],
    restricted: []
  },
  scheduler_admin: {
    full: [
      'generate','view','to do list','task','event','reschedule',
      'Data','solver','conflicts','history','io'
    ],
    read_write: [
      'generate','view','to do list','task','event','reschedule',
      'solver','conflicts','history','io'
    ],
    read_only: [
      'view','to do list','task','event','conflicts','history','io'
    ],
    restricted: []
  },
};

function normalizeRole(r) {
  const s = String(r || '').toLowerCase().replace(/\s+/g, '_');
  if (s === 'departmentadmin') return 'department_admin';
  if (s === 'examination_admin' || s === 'examinationadmin' || s === 'exam_administrator') return 'exam_admin';
  if (s === 'scheduleradmin') return 'scheduler_admin';
  return s;
}
function normalizeAccess(a) {
  const s = String(a || '').toLowerCase();
  if (s.includes('restricted')) return 'restricted';
  if (s.includes('full')) return 'full';
  if ((s.includes('read') && s.includes('write')) || s.includes('read_write') || s.includes('read and write')) return 'read_write';
  if (s.includes('read') && !s.includes('write')) return 'read_only';
  return s;
}
function allowedKeysFor(role, access) {
  const r = normalizeRole(role);
  const a = normalizeAccess(access);
  const table = MATRIX[r];
  if (!table) return [];
  return table[a] || [];
}

export default function AdminInterface() {
  const navigate = useNavigate();
  const location = useLocation();
  const { backendurl, userdata } = useContext(AppContent);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [openKeys, setOpenKeys] = useState({
    Scheduling: true, Examinations: true, Operations: true, Data: true, Settings: true, Reports: true, Administration: true
  });
  const [filter, setFilter] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  const [adminMeta, setAdminMeta] = useState({ role: 'Administrator', accessibility: 'full' });
  const [stats, setStats] = useState({ faculty: 0, students: 0, courses: 0, rooms: 0 });
  const [timetables, setTimetables] = useState([]);

  const overlayRef = useRef(null);

  const name = (userdata?.userName || 'Admin') + '';
  const adminId = userdata?.userID || userdata?._id || '';
  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  useEffect(() => { axios.defaults.withCredentials = true; }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 920px)');
    const sync = () => setSidebarOpen(!mq.matches);
    sync();
    mq.addEventListener ? mq.addEventListener('change', sync) : mq.addListener(sync);
    return () => {
      mq.removeEventListener ? mq.removeEventListener('change', sync) : mq.removeListener(sync);
    };
  }, []);

  // Close profile overlay when clicking outside the card
  useEffect(() => {
    const onClick = (e) => {
      if (profileOpen && overlayRef.current && !overlayRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [profileOpen]);

  useEffect(() => {
    if (window.matchMedia('(max-width: 920px)').matches) setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        // Stats
        try {
          const rs = await axios.get(`${backendurl}/admin/stats`);
          const d = rs?.data || {};
          setStats({
            faculty: Number(d.facultyCount || 0),
            students: Number(d.studentCount || 0),
            courses: Number(d.courseCount || 0),
            rooms: Number(d.roomCount || 0),
          });
        } catch {}

        // Admin meta (role/accessibility)
        try {
          const rm = await axios.get(`${backendurl}/getuserdata`);
          const m = rm?.data || {};
          if (m?.role || m?.accessibility) {
            setAdminMeta({
              role: m.role || 'Administrator',
              accessibility: m.accessibility || 'full',
            });
          }
        } catch {}

        // Timetables list for count only
        try {
          const rt = await axios.get(`${backendurl}/admin/timetables`, { params: { adminId } });
          const list = Array.isArray(rt?.data?.timetables) ? rt.data.timetables : [];
          setTimetables(list);
        } catch {
          setTimetables([]);
        }
      } catch {}
    };
    fetchAll();
  }, [backendurl, adminId]);

  const roleNorm = normalizeRole(adminMeta?.role);
  const accessNorm = normalizeAccess(adminMeta?.accessibility);
  const allowedKeys = useMemo(() => allowedKeysFor(roleNorm, accessNorm), [roleNorm, accessNorm]);
  const restricted = accessNorm === 'restricted' || allowedKeys.length === 0;

  const gatedBase = useMemo(
    () => menuConfigBase.filter(m => allowedKeys.includes(m.key)),
    [allowedKeys]
  );
  const filteredMenu = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return gatedBase;
    return gatedBase.filter(item => item.label.toLowerCase().includes(q));
  }, [filter, gatedBase]);

  const grouped = useMemo(() => {
    const map = {
      Scheduling: ['generate','view','reschedule'],
      Examinations: ['examscheduler','examtimetable'],
      Operations: ['to do list','task','event'],
      Data: ['Data','io'],
      Settings: ['solver'],
      Reports: ['conflicts','history'],
      Administration: ['users'],
    };
    const out = {};
    Object.keys(map).forEach(sec => {
      const keys = map[sec];
      const items = filteredMenu.filter(m => keys.includes(m.key));
      if (items.length) out[sec] = items;
    });
    return out;
  }, [filteredMenu]);

  const toggleOpen = (key) => setOpenKeys(s => ({ ...s, [key]: !s[key] }));
  const handleNav = (to) => { if (to) navigate(to); };
  const isActive = (to) => !!to && location.pathname.startsWith(to);

  // Add logout for profile overlay action
  const logout = async () => {
    try { await axios.post(`${backendurl}/logout`); } catch {}
    navigate('/');
  };

  return (
    <>
      {restricted ? (
        <div className="home admin-shell">
          {/* Requested header (unchanged) */}
          <header className="topbar admin-topbar">
            <div className="brand" onClick={() => navigate('/')}>
              <span className="brand__dot" />
              <span className="brand__name">Smart Timetable</span>
            </div>
            <div className="admin-actions">
              <div className="pill">{weekday}</div>
              <div className="pill">{dateStr}</div>
              <button
                className="profile-btn"
                type="button"
                onClick={() => setProfileOpen(p => !p)}
                aria-expanded={profileOpen}
                title="Profile"
              >
                <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
              </button>
              <ThemeToggle />
            </div>
          </header>

          <div className="admin-layout" style={{ placeItems:'center' }}>
            <div className="panel" style={{ maxWidth: 720 }}>
              <h3 className="content-title" style={{ marginTop:0 }}>Access Restricted</h3>
              <p className="content-sub">You are restricted to access the admin portal.</p>
            </div>
          </div>

          {/* New profile overlay */}
          {profileOpen && (
            <div className="profile-overlay">
              <div
                className="profile-card glow-surface"
                ref={overlayRef}
                role="dialog"
                aria-modal="true"
                aria-label="Profile"
              >
                <div className="profile-card-head">
                  <div className="avatar lg">{name.slice(0, 1).toUpperCase()}</div>
                  <div className="profile-meta">
                    <div className="profile-name">{name}</div>
                    <div className="profile-role">{adminMeta.role} • {adminMeta.accessibility}</div>
                  </div>
                  <button className="close-x" onClick={() => setProfileOpen(false)} aria-label="Close">✕</button>
                </div>

                <div className="profile-grid">
                  <div className="p-row"><span className="p-label">Name</span><span className="p-val">{name}</span></div>
                  <div className="p-row"><span className="p-label">Role</span><span className="p-val">{adminMeta.role}</span></div>
                  <div className="p-row"><span className="p-label">Accessibility</span><span className="p-val">{adminMeta.accessibility}</span></div>
                </div>

                <div className="profile-actions">
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/profile'); }}>Profile information</button>
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/account'); }}>Account settings</button>
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/history'); }}>Account activity</button>
                  <button className="submit glow-primary" onClick={() => { setProfileOpen(false); logout(); }}>Logout</button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="home admin-shell">
          {/* Requested header (unchanged) */}
          <header className="topbar admin-topbar">
            <div className="brand" onClick={() => navigate('/')}>
              <span className="brand__dot" />
              <span className="brand__name">Smart Timetable</span>
            </div>
            <div className="admin-actions">
              <div className="pill">{weekday}</div>
              <div className="pill">{dateStr}</div>
              <button
                className="profile-btn"
                type="button"
                onClick={() => setProfileOpen(p => !p)}
                aria-expanded={profileOpen}
                title="Profile"
              >
                <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
              </button>
              <ThemeToggle />
            </div>
          </header>

          {/* Layout: only sidebar scrolls; dashboard shows counts only */}
          <div className="admin-layout">
            {/* Sidebar with its own scroll */}
            <aside className={`admin-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
              <div className="sidebar-scroll">
                <div className="sidebar-search">
                  <input
                    className="glow-input"
                    placeholder="Search menu..."
                    value={filter}
                    onChange={e => setFilter(e.target.value)}
                  />
                  <button className="profile-btn" onClick={() => setSidebarOpen(o => !o)} title="Toggle sidebar">☰</button>
                </div>

                <div className="menu ">
                  {Object.keys(grouped).map(section => (
                    <div key={section} className="menu-section">
                      <div className="menu-item has-children" onClick={() => toggleOpen(section)}>
                        <div className="icon"></div>
                        <div className="label" style={{ fontWeight:600 }}>{section}</div>
                        <div className="chev">{openKeys[section] ? '⌄' : '›'}</div>
                      </div>
                      {openKeys[section] && (
                        <div className="submenu ">
                          {grouped[section].map(item => (
                            <div
                              key={item.key}
                              className={`submenu-item ${isActive(item.to) ? 'active' : ''} `}
                              onClick={() => handleNav(item.to)}
                            >
                              {/* Only each item's own icon and label (no dot) */}
                              <div>{item.icon} {item.label}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* Dashboard without its own scrollbar: counts only */}
            <main className="admin-dashboard">
              {/* Head */}
              <div className="content-head panel">
                <div className="crumbs">Home / Dashboard</div>
                <h2 className="content-title">Welcome back, {name}</h2>
                <p className="content-sub">{weekday}, {dateStr}</p>
              </div>

              {/* KPIs: faculty, students, courses, rooms, timetables generated */}
              <div className="kpis">
                <div className="kpi "><div className="kpi-num ">{stats.faculty}</div><div className="kpi-label">Faculty</div></div>
                <div className="kpi"><div className="kpi-num">{stats.students}</div><div className="kpi-label">Students</div></div>
                <div className="kpi"><div className="kpi-num">{stats.courses}</div><div className="kpi-label">Courses</div></div>
                <div className="kpi"><div className="kpi-num">{stats.rooms}</div><div className="kpi-label">Rooms</div></div>
                <div className="kpi"><div className="kpi-num">{timetables.length}</div><div className="kpi-label">Timetables Generated</div></div>
              </div>
            </main>
          </div>

          {/* New profile overlay */}
          {profileOpen && (
            <div className="profile-overlay">
              <div
                className="profile-card glow-surface"
                ref={overlayRef}
                role="dialog"
                aria-modal="true"
                aria-label="Profile"
              >
                <div className="profile-card-head">
                  <div className="avatar lg">{name.slice(0, 1).toUpperCase()}</div>
                  <div className="profile-meta">
                    <div className="profile-name">{name}</div>
                    <div className="profile-role">{adminMeta.role} • {adminMeta.accessibility}</div>
                  </div>
                  <button className="close-x" onClick={() => setProfileOpen(false)} aria-label="Close">✕</button>
                </div>

                <div className="profile-grid">
                  <div className="p-row"><span className="p-label">Name</span><span className="p-val">{name}</span></div>
                  <div className="p-row"><span className="p-label">Role</span><span className="p-val">{adminMeta.role}</span></div>
                  <div className="p-row"><span className="p-label">Accessibility</span><span className="p-val">{adminMeta.accessibility}</span></div>
                </div>

                <div className="profile-actions">
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/profile'); }}>Profile information</button>
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/account'); }}>Account settings</button>
                  <button className="quick glow-btn" onClick={() => { setProfileOpen(false); navigate('/admin/history'); }}>Account activity</button>
                  <button className="submit glow-primary" onClick={() => { setProfileOpen(false); logout(); }}>Logout</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
