import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/Home.css';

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

const roles = [
  {
    key: 'admin',
    title: 'Admin',
    subtitle: 'Manage institute-wide schedules',
    route: '/admin-login',
    gradient: 'linear-gradient(135deg,#7c3aed 0%,#22d3ee 100%)',
    accent: '#7c3aed',
    actions: [
      { label: 'Generate Timetable', to: '/admin/generate' },
      { label: 'Import Data', to: '/admin/import' },
      { label: 'Constraints', to: '/admin/constraints' },
    ],
    Icon: (props) => (
      <svg viewBox="0 0 24 24" width="28" height="28" {...props}>
        <path fill="currentColor" d="M3 7h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zm2-4h14a2 2 0 0 1 2 2v2H3V5a2 2 0 0 1 2-2zm3 8h8v2H8v-2z"/>
      </svg>
    ),
  },
  {
    key: 'faculty',
    title: 'Faculty',
    subtitle: 'View load, swap, and requests',
    route: '/faculty-login',
    gradient: 'linear-gradient(135deg,#22d3ee 0%,#10b981 100%)',
    accent: '#10b981',
    actions: [
      { label: 'My Schedule', to: '/faculty/schedule' },
      { label: 'Swap/Request', to: '/faculty/requests' },
      { label: 'Weekly Loads', to: '/faculty/loads' },
    ],
    Icon: (props) => (
      <svg viewBox="0 0 24 24" width="28" height="28" {...props}>
        <path fill="currentColor" d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4.33 0-8 1.92-8 4.29V21h16v-2.71C20 15.92 16.33 14 12 14z"/>
      </svg>
    ),
  },
  {
    key: 'student',
    title: 'Student',
    subtitle: 'Today’s classes and rooms',
    route: '/student-login',
    gradient: 'linear-gradient(135deg,#f59e0b 0%,#ef4444 100%)',
    accent: '#ef4444',
    actions: [
      { label: 'Today', to: '/student/today' },
      { label: 'Full Timetable', to: '/student/timetable' },
      { label: 'Exam Slots', to: '/student/exams' },
    ],
    Icon: (props) => (
      <svg viewBox="0 0 24 24" width="28" height="28" {...props}>
        <path fill="currentColor" d="M12 3l9.5 4.5-9.5 4.5L2.5 7.5 12 3zm0 7l7.5-3.55V14a3 3 0 0 1-3 3H7.5A3 3 0 0 1 4.5 14V6.45L12 10z"/>
      </svg>
    ),
  },
];

const announcements = [
  { id: 1, text: 'Semester IV labs reshuffled for Wed (Blocks B & C)', tone: 'info' },
  { id: 2, text: 'Exam slot matrix draft published for review', tone: 'warn' },
  { id: 3, text: 'Maintenance window: Sat 7–9 PM IST', tone: 'info' },
];

const statsSeed = [
  { label: 'Programs', value: 18 },
  { label: 'Faculty', value: 126 },
  { label: 'Rooms', value: 64 },
  { label: 'Sections', value: 42 },
];

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="toggle" onClick={toggle} aria-label="Toggle theme" title="Toggle theme">
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}

function QuickAction({ label, onClick }) {
  return (
    <button className="quick" onClick={onClick}>
      {label}
    </button>
  );
}

export default function Home() {
  const navigate = useNavigate();

  const [stats, setStats] = useState(statsSeed.map(s => ({ ...s, shown: 0 })));
  useEffect(() => {
    // simple counter animation
    const duration = 800;
    const start = performance.now();
    let raf = null;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      setStats(statsSeed.map(s => ({ ...s, shown: Math.round(s.value * p) })));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => raf && cancelAnimationFrame(raf);
  }, []);

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  return (
    <div className="home">
      <div className="bg">
        <div className="bg-gradient" />
        <div className="bg-grid" />
      </div>

      <header className="topbar">
        <div className="brand" onClick={() => navigate('/')}>
          <span className="brand__dot" />
          <span className="brand__name">Smart Timetable</span>
        </div>
        <nav className="topnav">
          <button className="link" onClick={() => navigate('/about')}>About</button>
          <button className="link" onClick={() => navigate('/docs')}>Docs</button>
          <ThemeToggle />
        </nav>
      </header>

      <main className="main">
        <section className="hero glass">
          <div className="hero__text">
            <h1 className="hero__title">
              Plan less, run more.
            </h1>
            <p className="hero__sub">
              Constraint‑aware schedules for campuses, auto‑balanced and conflict‑free.
            </p>
            <div className="hero__meta">
              <span className="pill">{weekday}</span>
              <span className="pill">{dateStr}</span>
            </div>
            <div className="hero__actions">
              <QuickAction label="Find classroom" onClick={() => navigate('/student-login')} />
              <QuickAction label="Generate timetable" onClick={() => navigate('/admin-login')} />
              <QuickAction label="Know your schedule" onClick={() => navigate('/faculty-login')} />
            </div>
          </div>
          <div className="hero__panel">
            <div className="stats">
              {stats.map(s => (
                <div key={s.label} className="stat">
                  <div className="stat__num">{s.shown}</div>
                  <div className="stat__label">{s.label}</div>
                </div>
              ))}
            </div>
            <div className="ann">
              <div className="ann__track">
                {announcements.map(a => (
                  <span key={a.id} className={`ann__item ${a.tone}`}>{a.text}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="roles">
          <div className="roles__grid">
            {roles.map((r) => (
              <article
                key={r.key}
                className="role"
                onClick={() => navigate(r.route)}
                style={{ '--role-accent': r.accent }}
              >
                <div className="role__border" style={{ background: r.gradient }} />
                <div className="role__body">
                  <div className="role__icon" style={{ color: r.accent }}>
                    <r.Icon />
                  </div>
                  <h3 className="role__title">{r.title}</h3>
                  <p className="role__sub">{r.subtitle}</p>
                  <div className="role__chips">
                    {r.actions.map(a => (
                      <button
                        key={a.label}
                        className="chip"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(a.to);
                        }}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="foot__left">© {new Date().getFullYear()} Smart Timetable</div>
        <div className="foot__right">
          <span className="dot dot--ok" /> System healthy
        </div>
      </footer>
    </div>
  );
}
