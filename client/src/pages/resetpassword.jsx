// src/pages/Resetpassword.jsx
import React, { useEffect, useMemo, useRef, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/resetpassword.css';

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

export default function Resetpassword() {
  const navigate = useNavigate();
  const { backendurl } = useContext(AppContent);

  const [emailsent, setemailsend] = useState(false);
  const [otpsent, setotpsent] = useState(false);

  const [email, setemail] = useState('');
  const [otp, setotp] = useState('');
  const [password, setpassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const inputRefs = useRef([]);
  const [resendIn, setResendIn] = useState(0);

  const weekday = useMemo(
    () => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()),
    []
  );
  const dateStr = useMemo(
    () => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()),
    []
  );
  const otpDigits = 6;

  useEffect(() => {
    axios.defaults.withCredentials = true;
  }, []);

  useEffect(() => {
    let t;
    if (emailsent && !otpsent && resendIn > 0) {
      t = setTimeout(() => setResendIn(v => Math.max(0, v - 1)), 1000);
    }
    return () => t && clearTimeout(t);
  }, [emailsent, otpsent, resendIn]);

  // CRITICAL: use exact trimmed email (no lowercasing) to match backend lookup keys
  const emailToSend = email.trim();
  const validEmail = /\S+@\S+\.\S+/.test(emailToSend);
  const validPassword = password.trim().length >= 6;

  // Read OTP as string from refs to preserve leading zeros; only digits allowed
  const readOtpFromRefs = () =>
    inputRefs.current.map(el => (el?.value || '')).join('').replace(/\D/g, '');

  const onOtpInput = (e, idx) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 1);
    e.target.value = v;
    if (v && idx < otpDigits - 1) inputRefs.current[idx + 1]?.focus();
  };

  const onOtpKeyDown = (e, idx) => {
    if (e.key === 'Backspace' && !e.currentTarget.value && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const onOtpPaste = (e) => {
    e.preventDefault();
    const paste = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, otpDigits);
    paste.split('').forEach((ch, i) => {
      if (inputRefs.current[i]) inputRefs.current[i].value = ch;
    });
    const next = Math.min(paste.length, otpDigits - 1);
    inputRefs.current[next]?.focus();
  };

  const sendEmail = async (e) => {
    e.preventDefault();
    if (!validEmail || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      // Server endpoint: POST /Resetpasswordotp (case as in routes)
      const res = await axios.post(`${backendurl}/resetpasswordotp`, { email: emailToSend });
      const data = res?.data;
      if (data?.success) {
        setemailsend(true);
        setResendIn(45);
        setMsg({ type: 'success', text: data?.message || 'OTP sent to email' });
      } else {
        setMsg({ type: 'error', text: data?.message || 'Failed to send OTP' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  // IMPORTANT CHANGE:
  // Do not call a separate /verifyresetotp step (which may be missing or mismatched).
  // Instead, accept the 6-digit OTP locally and defer true verification to POST /resetpassword.
  const acceptOtpAndContinue = (e) => {
    e.preventDefault();
    const otpFromRefs = readOtpFromRefs();
    if (otpFromRefs.length !== otpDigits) {
      setMsg({ type: 'error', text: `Enter ${otpDigits}-digit OTP` });
      return;
    }
    setotp(otpFromRefs);
    setotpsent(true);
    setMsg({ type: 'success', text: 'OTP captured. Set a new password.' });
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    if (!validPassword || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      // Final verification and reset occur here on the server
      // Endpoint: POST /resetpassword with { email, otp, password }
      const res = await axios.post(`${backendurl}/resetpassword`, {
        email: emailToSend,
        otp,
        password,
      });
      const data = res?.data;
      if (data?.success) {
        setemailsend(false);
        setotpsent(false);
        setemail('');
        setotp('');
        inputRefs.current.forEach(el => el && (el.value = ''));
        setpassword('');
        setMsg({ type: 'success', text: data?.message || 'Password updated successfully' });
        navigate('/');
      } else {
        setMsg({ type: 'error', text: data?.message || 'Invalid OTP or unable to reset password' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (!emailsent || otpsent || resendIn > 0 || !validEmail) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/resetpasswordotp`, { email: emailToSend });
      const data = res?.data;
      if (data?.success) {
        setResendIn(45);
        setMsg({ type: 'success', text: data?.message || 'OTP resent' });
      } else {
        setMsg({ type: 'error', text: data?.message || 'Could not resend OTP' });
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
            <h1 className="hero__title">Reset password</h1>
            <p className="hero__sub">Securely recover account access with email verification</p>
            <div className="hero__meta">
              <span className="pill">{weekday}</span>
              <span className="pill">{dateStr}</span>
            </div>
            <div className="hero__actions">
              <button className="glow-btn" type="button" onClick={() => navigate('/')}>Go to home</button>
            </div>
          </div>

          <div className="hero__panel">
            {msg.text ? <div className={`banner ${msg.type}`}>{msg.text}</div> : null}

            {!emailsent && !otpsent && (
              <form className="login-card glow-surface" onSubmit={sendEmail} noValidate>
                <h2 className="login-title">Step 1 — Email</h2>
                <label className="login-label" htmlFor="email">Registered email</label>
                <input
                  id="email"
                  className="glow-btn"
                  type="email"
                  autoComplete="email"
                  placeholder="name@institute.edu"
                  value={email}
                  onChange={(e) => setemail(e.target.value)}
                  aria-invalid={!validEmail && email.length > 0}
                />
                {!validEmail && email.length > 0 && (
                  <div className="hint">Enter a valid institute email</div>
                )}

                <div className="row">
                  <button className="submit glow-primary" type="submit" disabled={!validEmail || loading}>
                    {loading ? 'Sending OTP…' : 'Send OTP'}
                  </button>
                 
                </div>
              </form>
            )}

            {emailsent && !otpsent && (
              <form className="login-card glow-surface" onSubmit={acceptOtpAndContinue} noValidate>
                <h2 className="login-title">Step 2 — Enter OTP</h2>
                <p className="otp-sub">Enter the 6‑digit code sent to email</p>
                <div className="otp-grid" onPaste={onOtpPaste}>
                  {Array.from({ length: otpDigits }).map((_, i) => (
                    <input
                      key={i}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      className="otp-box glow-input"
                      ref={el => (inputRefs.current[i] = el)}
                      onInput={(e) => onOtpInput(e, i)}
                      onKeyDown={(e) => onOtpKeyDown(e, i)}
                      aria-label={`OTP digit ${i + 1}`}
                    />
                  ))}
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="link small"
                    onClick={resendOtp}
                    disabled={resendIn > 0 || loading}
                  >
                    {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
                  </button>
                  <div style={{ display: 'flex', gap: 10 }}>
                    
                    <button className="submit" type="submit" disabled={loading}>
                      {loading ? 'Checking…' : 'Continue'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {emailsent && otpsent && (
              <form className="login-card glow-surface" onSubmit={resetPassword} noValidate>
                <h2 className="login-title">Step 3 — New password</h2>
                <label className="login-label" htmlFor="password">Password</label>
                <div className="pw">
                  <input
                    id="password"
                    className="glow-btn"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setpassword(e.target.value)}
                    aria-invalid={!validPassword && password.length > 0}
                  />
                  <button
                    className="pw-toggle"
                    type="button"
                    onClick={() => setShowPw(s => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? '🙈' : '👁️'}
                  </button>
                </div>
                {!validPassword && password.length > 0 && (
                  <div className="hint">Password must be at least 6 characters</div>
                )}

                <div className="row">
                  <button className="submit glow-primary" type="submit" disabled={!validPassword || loading}>
                    {loading ? 'Updating…' : 'Update password'}
                  </button>
                  
                </div>
              </form>
            )}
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
