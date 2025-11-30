// src/pages/AdminLogin.jsx
import React, { useEffect, useMemo, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/Adminlogin.css'; // ensure this imports AFTER Home.css and mirrors Student/Verify classes

function useTheme() {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem('theme');
    if (stored) return stored;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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

export default function AdminLogin() {
  const navigate = useNavigate();
  const { backendurl, getuserdata, setisloggedin } = useContext(AppContent);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => { axios.defaults.withCredentials = true; }, []);

  const validEmail = useMemo(() => /\S+@\S+\.\S+/.test(email.trim()), [email]);
  const validPassword = useMemo(() => password.trim().length >= 6, [password]);
  const canSubmit = validEmail && validPassword && !loading;

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/adminlogin`, { email: email.trim(), password: password.trim() });
      const data = res?.data;
      if (!data?.success) {
        setMsg({ type: 'error', text: data?.message || 'Login failed' });
        setLoading(false);
        return;
      }

      setisloggedin(true);
      await getuserdata();

      const otpRes = await axios.post(`${backendurl}/sendverifyotp`);
      const otpData = otpRes?.data;
      if (otpData?.success) {
        setMsg({ type: 'success', text: 'OTP sent to registered email' });
        navigate('/verifyaccount');
      } else {
        setMsg({ type: 'error', text: otpData?.message || 'Could not send OTP' });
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
            <h1 className="hero__title">Admin sign in</h1>
            <p className="hero__sub">Use authorized institute credentials to access scheduler controls</p>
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
              <h2 className="login-title">Enter credentials</h2>

              <label className="login-label" htmlFor="email">Email</label>
              <input
                id="email"
                className="glow-btn"
                type="email"
                autoComplete="username"
                placeholder="admin@institute.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!validEmail && email.length > 0}
              />
              {!validEmail && email.length > 0 && <div className="hint">Enter a valid institute email</div>}

              <label className="login-label" htmlFor="password">Password</label>
              <div className="pw">
                <input
                  id="password"
                  className="glow-btn"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!validPassword && password.length > 0}
                />
                <button className="pw-toggle" type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? '🙈' : '👁️'}
                </button>
              </div>
              {!validPassword && password.length > 0 && <div className="hint">Password must be at least 6 characters</div>}

              <div className="row">
                <label className="check">
                  <input type="checkbox" />
                  <span>Remember device</span>
                </label>
                <button type="button" className="link small" onClick={() => navigate('/resetpassword')}>Forgot password?</button>
              </div>

              <button className="submit glow-primary" type="submit" disabled={!canSubmit}>
                {loading ? 'Signing in…' : 'Sign in'}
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
