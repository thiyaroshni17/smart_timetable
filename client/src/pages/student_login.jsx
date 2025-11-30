import React, { useEffect, useMemo, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/StudentLogin.css';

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
    <button className="toggle" onClick={toggle} aria-label="Toggle theme" title="Toggle theme">
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}

export default function StudentLogin() {
  const navigate = useNavigate();
  const { backendurl, getuserdata } = useContext(AppContent);

  const [mode, setMode] = useState('signup'); // 'signup' | 'login'
  const [name, setName] = useState('');
  const [userID, setUserID] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    axios.defaults.withCredentials = true;
  }, []);

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  const validEmail = useMemo(() => /\S+@\S+\.\S+/.test(email), [email]);
  const validPassword = useMemo(() => password.trim().length >= 6, [password]);
  const validName = useMemo(() => name.trim().length >= 2, [name]);
  const validUserID = useMemo(() => userID.trim().length >= 2, [userID]);

  const canSubmit =
    !loading &&
    validEmail &&
    validPassword &&
    (mode === 'login' || (validName && validUserID));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setMsg({ type: '', text: '' });

    try {
      if (mode === 'signup') {
        const { data } = await axios.post(`${backendurl}/studentregister`, {
          userName: name,
          userID,
          email,
          password,
        });
        if (!data?.success) {
          setMsg({ type: 'error', text: data?.message || 'Signup failed' });
          setLoading(false);
          return;
        }
        await getuserdata();
        const sendotp = await axios.post(`${backendurl}/sendverifyotp`);
        if (sendotp?.data?.success) {
          setMsg({ type: 'success', text: 'OTP sent to registered email' });
          navigate('/verifyaccount');
        } else {
          setMsg({ type: 'error', text: sendotp?.data?.message || 'Could not send OTP' });
        }
      } else {
        const { data } = await axios.post(`${backendurl}/studentlogin`, { email, password });
        if (!data?.success) {
          setMsg({ type: 'error', text: data?.message || 'Login failed' });
          setLoading(false);
          return;
        }
        await getuserdata();
        const sendotp = await axios.post(`${backendurl}/sendverifyotp`);
        if (sendotp?.data?.success) {
          setMsg({ type: 'success', text: 'OTP sent to registered email' });
          navigate('/verifyaccount');
        } else {
          setMsg({ type: 'error', text: sendotp?.data?.message || 'Could not send OTP' });
        }
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="home" data-glow-accent="#22d3ee">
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
          <button className="link" onClick={() => navigate('/about')} type="button">About</button>
          <button className="link" onClick={() => navigate('/docs')} type="button">Docs</button>
          <ThemeToggle />
        </nav>
      </header>

      <main className="main">
        <section className="hero glass">
          <div className="hero__text">
            <h1 className="hero__title">
              {mode === 'signup' ? 'Join as Student' : 'Welcome back, Student'}
            </h1>
            <p className="hero__sub">
              {mode === 'signup'
                ? 'Create an account with institute email'
                : 'Sign in to view timetable and updates'}
            </p>
            <div className="hero__meta">
              <span className="pill">{weekday}</span>
              <span className="pill">{dateStr}</span>
            </div>
            <div className="hero__actions">
              <button className="glow-btn" type="button" onClick={() => navigate('/')}>Go to home</button>
              <button className="glow-btn" type="button" onClick={() => navigate('/resetpassword')}>Reset password</button>
            </div>
          </div>

          <div className="hero__panel">
            {msg.text ? <div className={`banner ${msg.type}`}>{msg.text}</div> : null}

            <form className="login-card glow-surface" onSubmit={handleSubmit} noValidate>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 className="login-title" style={{ margin: 0 }}>
                  {mode === 'signup' ? 'Student signup' : 'Student sign in'}
                </h2>
                <button
                  type="button"
                  className="link small"
                  style={{outline:"none"}}
                  onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}
                >
                  {mode === 'signup' ? 'Have an account? Sign in' : 'New here? Create account'}
                </button>
              </div>

              {mode === 'signup' && (
                <>
                  <label className="login-label" htmlFor="name">Full name</label>
                  <input
                    id="name"
                    className="glow-btn"
                    type="text"
                    placeholder="A B Kumar"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={!validName && name.length > 0}
                  />
                  {!validName && name.length > 0 && (
                    <div className="hint">Enter a valid name</div>
                  )}

                  <label className="login-label" htmlFor="userID">Student ID</label>
                  <input
                    id="userID"
                    className="glow-btn"
                    type="text"
                    placeholder="REG-2025-0012"
                    value={userID}
                    onChange={(e) => setUserID(e.target.value)}
                    aria-invalid={!validUserID && userID.length > 0}
                  />
                  {!validUserID && userID.length > 0 && (
                    <div className="hint">Enter a valid student ID</div>
                  )}
                </>
              )}

              <label className="login-label" htmlFor="email">Email</label>
              <input
                id="email"
                className="glow-btn"
                type="email"
                autoComplete="username"
                placeholder="student@institute.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!validEmail && email.length > 0}
              />
              {!validEmail && email.length > 0 && (
                <div className="hint">Enter a valid institute email</div>
              )}

              <label className="login-label" htmlFor="password">Password</label>
              <div className="pw">
                <input
                  id="password"
                  className="glow-btn"
                  type={showPw ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!validPassword && password.length > 0}
                />
                <button
                  className="pw-toggle"
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  {showPw ? '🙈' : '👁️'}
                </button>
              </div>
              {!validPassword && password.length > 0 && (
                <div className="hint">Password must be at least 6 characters</div>
              )}

              <div className="row">
                <label className="check">
                  <input type="checkbox" />
                  <span>Remember device</span>
                </label>
                <button
                  type="button"
                  className="link small"
                  onClick={() => navigate('/resetpassword')}
                >
                  Forgot password?
                </button>
              </div>

              <button className="submit glow-primary" type="submit" disabled={!canSubmit}>
                {loading ? (mode === 'signup' ? 'Creating account…' : 'Signing in…') : (mode === 'signup' ? 'Create account' : 'Sign in')}
              </button>
            </form>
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
