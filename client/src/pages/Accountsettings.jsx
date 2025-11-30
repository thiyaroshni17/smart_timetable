// src/pages/AccountSettings.jsx
import React, { useEffect, useMemo, useRef, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/accountsettings.css';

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
    <button className="toggle" onClick={toggle} aria-label="Toggle theme" title="Toggle theme">
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}

export default function AccountSettings() {
  const navigate = useNavigate();
  const { backendurl } = useContext(AppContent);

  const [tab, setTab] = useState('security'); // security | email | sessions | notifications
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Change password state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [show1, setShow1] = useState(false);
  const [show2, setShow2] = useState(false);
  const [show3, setShow3] = useState(false);

  // Update email state
  const [newEmail, setNewEmail] = useState('');
  const [emailStep, setEmailStep] = useState(1); // 1=request, 2=confirm
  const otpRefs = useRef([]);
  const otpLen = 6;
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.defaults.withCredentials = true;
  }, []);

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);
  const validPw = newPw.trim().length >= 6 && newPw === confirmPw && currentPw.length > 0;
  const validEmail = /\S+@\S+\.\S+/.test(newEmail.trim());

  const submitChangePassword = async (e) => {
    e.preventDefault();
    if (!validPw || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/account/change-password`, {
        currentPassword: currentPw,
        newPassword: newPw,
      });
      const data = res?.data;
      if (data?.success) {
        setMsg({ type: 'success', text: data?.message || 'Password updated successfully' });
        setCurrentPw(''); setNewPw(''); setConfirmPw('');
      } else {
        setMsg({ type: 'error', text: data?.message || 'Failed to update password' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const requestEmailOtp = async (e) => {
    e.preventDefault();
    if (!validEmail || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/account/update-email/request`, {
        newEmail: newEmail.trim(),
      });
      const data = res?.data;
      if (data?.success) {
        setMsg({ type: 'success', text: data?.message || 'OTP sent to new email' });
        setEmailStep(2);
      } else {
        setMsg({ type: 'error', text: data?.message || 'Failed to send OTP' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const readOtp = () => otpRefs.current.map(el => (el?.value || '')).join('').replace(/\D/g, '');

  const confirmEmailChange = async (e) => {
    e.preventDefault();
    const otp = readOtp();
    if (otp.length !== otpLen || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/account/update-email/confirm`, {
        newEmail: newEmail.trim(),
        otp,
      });
      const data = res?.data;
      if (data?.success) {
        setMsg({ type: 'success', text: data?.message || 'Email updated successfully' });
        setEmailStep(1);
        setNewEmail('');
        otpRefs.current.forEach(el => el && (el.value = ''));
      } else {
        setMsg({ type: 'error', text: data?.message || 'Invalid OTP or failed to update email' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const onOtpInput = (e, idx) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 1);
    e.target.value = v;
    if (v && idx < otpLen - 1) otpRefs.current[idx + 1]?.focus();
  };
  const onOtpKeyDown = (e, idx) => {
    if (e.key === 'Backspace' && !e.currentTarget.value && idx > 0) otpRefs.current[idx - 1]?.focus();
  };

  return (
    <div className="home settings-shell" data-glow-accent="#22d3ee">
      <div className="bg">
        <div className="bg-gradient" />
        <div className="bg-grid" />
      </div>

      <header className="topbar settings-topbar">
        <div className="brand" onClick={() => navigate('/admin-interface')}>
          <span className="brand__dot" />
          <span className="brand__name">Smart Timetable</span>
        </div>
        <nav className="topnav">
          <span className="pill">{weekday}</span>
          <span className="pill">{dateStr}</span>
          <ThemeToggle />
        </nav>
      </header>

      <main className="settings-main">
        {msg.text ? <div className={`banner ${msg.type}`}>{msg.text}</div> : null}

        <div className="settings-layout">
          <aside className="settings-nav glow-surface">
            <button className={`tab ${tab==='security'?'active':''}`} onClick={() => setTab('security')}>Security</button>
            <button className={`tab ${tab==='email'?'active':''}`} onClick={() => setTab('email')}>Email</button>
            <button className={`tab ${tab==='sessions'?'active':''}`} onClick={() => setTab('sessions')}>Sessions</button>
            <button className={`tab ${tab==='notifications'?'active':''}`} onClick={() => setTab('notifications')}>Notifications</button>
          </aside>

          <section className="settings-content">
            {tab === 'security' && (
              <form className="panel glow-surface" onSubmit={submitChangePassword}>
                <h2 className="title">Change password</h2>
                <p className="sub">Set a strong password with at least 6 characters</p>

                <label className="login-label" htmlFor="cpw">Current password</label>
                <div className="pw">
                  <input
                    id="cpw"
                    className="login-input glow-input"
                    type={show1 ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button className="pw-toggle" type="button" onClick={() => setShow1(s=>!s)}>{show1 ? '🙈' : '👁️'}</button>
                </div>

                <label className="login-label" htmlFor="npw">New password</label>
                <div className="pw">
                  <input
                    id="npw"
                    className="login-input glow-input"
                    type={show2 ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button className="pw-toggle" type="button" onClick={() => setShow2(s=>!s)}>{show2 ? '🙈' : '👁️'}</button>
                </div>

                <label className="login-label" htmlFor="cnpw">Confirm new password</label>
                <div className="pw">
                  <input
                    id="cnpw"
                    className="login-input glow-input"
                    type={show3 ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button className="pw-toggle" type="button" onClick={() => setShow3(s=>!s)}>{show3 ? '🙈' : '👁️'}</button>
                </div>

                {newPw && confirmPw && newPw !== confirmPw ? <div className="hint">Passwords do not match</div> : null}
                {newPw && newPw.length < 6 ? <div className="hint">Password must be at least 6 characters</div> : null}

                <div className="row">
                  <button className="submit glow-primary" type="submit" disabled={!validPw || loading}>
                    {loading ? 'Updating…' : 'Update password'}
                  </button>
                  <button className="link small" type="button" onClick={() => navigate('/admin-interface')}>Back to dashboard</button>
                </div>
              </form>
            )}

            {tab === 'email' && (
              <div className="panel glow-surface">
                <h2 className="title">Update email</h2>
                <p className="sub">Use a valid institute email for account notifications</p>

                {emailStep === 1 && (
                  <form onSubmit={requestEmailOtp} noValidate>
                    <label className="login-label" htmlFor="nemail">New email</label>
                    <input
                      id="nemail"
                      className="login-input glow-input"
                      type="email"
                      placeholder="name@institute.edu"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      autoComplete="email"
                      aria-invalid={!validEmail && newEmail.length > 0}
                    />
                    {!validEmail && newEmail.length > 0 && <div className="hint">Enter a valid email</div>}

                    <div className="row">
                      <button className="submit" type="submit" disabled={!validEmail || loading}>
                        {loading ? 'Sending OTP…' : 'Send OTP'}
                      </button>
                      <button className="link small" type="button" onClick={() => navigate('/admin-interface')}>Back to dashboard</button>
                    </div>
                  </form>
                )}

                {emailStep === 2 && (
                  <form onSubmit={confirmEmailChange} noValidate>
                    <p className="sub">Enter the 6‑digit OTP sent to your new email</p>
                    <div className="otp-grid">
                      {Array.from({ length: otpLen }).map((_, i) => (
                        <input
                          key={i}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={1}
                          className="otp-box glow-input"
                          ref={el => (otpRefs.current[i] = el)}
                          onInput={(e) => onOtpInput(e, i)}
                          onKeyDown={(e) => onOtpKeyDown(e, i)}
                          aria-label={`OTP digit ${i + 1}`}
                        />
                      ))}
                    </div>
                    <div className="row">
                      <button className="submit glow-primary" type="submit" disabled={loading}>
                        {loading ? 'Verifying…' : 'Confirm change'}
                      </button>
                      <button className="link small" type="button" onClick={() => setEmailStep(1)}>Change email</button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {tab === 'sessions' && (
              <div className="panel glow-surface">
                <h2 className="title">Sessions</h2>
                <p className="sub">Manage active sessions and sign‑in state</p>
                <div className="row">
                  <button
                    className="quick glow-btn"
                    type="button"
                    onClick={async () => {
                      setMsg({ type: '', text: '' });
                      try {
                        // Optional: implement /account/logout-all on backend
                        await axios.post(`${backendurl}/logout`);
                        setMsg({ type: 'success', text: 'Signed out from this session' });
                        navigate('/');
                      } catch (e) {
                        setMsg({ type: 'error', text: e?.response?.data?.message || e?.message || 'Failed to logout' });
                      }
                    }}
                  >
                    Logout this session
                  </button>
                  <button className="quick" type="button" disabled title="Implement server session revocation to enable">
                    Logout all devices (requires server support)
                  </button>
                </div>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="panel glow-surface">
                <h2 className="title">Notifications</h2>
                <p className="sub">Email alerts for timetable runs, approvals, and failures</p>
                <div className="row">
                  <label className="toggle-line">
                    <input type="checkbox" disabled />
                    <span>Timetable run status (pending server support)</span>
                  </label>
                </div>
                <div className="row">
                  <label className="toggle-line">
                    <input type="checkbox" disabled />
                    <span>Exam schedule updates (pending server support)</span>
                  </label>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
