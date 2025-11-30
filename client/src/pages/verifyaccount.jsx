// src/pages/Verifyaccount.jsx
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/verifyaccount.css';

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

export default function Verifyaccount() {
  const navigate = useNavigate();
  const { backendurl, userdata, getuserdata } = useContext(AppContent);

  const inputRefs = useRef([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const otpDigits = 6;
  useEffect(() => { axios.defaults.withCredentials = true; }, []);
  useEffect(() => {
    let t;
    if (resendIn > 0) t = setTimeout(() => setResendIn(v => Math.max(0, v - 1)), 1000);
    return () => t && clearTimeout(t);
  }, [resendIn]);

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
  const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  const readOtp = () => inputRefs.current.map(el => (el?.value || '')).join('').replace(/\D/g, '');

  const onOtpInput = (e, idx) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, 1);
    e.target.value = v;
    if (v && idx < otpDigits - 1) inputRefs.current[idx + 1]?.focus();
  };
  const onOtpKeyDown = (e, idx) => {
    if (e.key === 'Backspace' && !e.currentTarget.value && idx > 0) inputRefs.current[idx - 1]?.focus();
  };
  const onOtpPaste = (e) => {
    e.preventDefault();
    const paste = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, otpDigits);
    paste.split('').forEach((ch, i) => { if (inputRefs.current[i]) inputRefs.current[i].value = ch; });
    const next = Math.min(paste.length, otpDigits - 1);
    inputRefs.current[next]?.focus();
  };

  const routeByRole = async () => {
    let role = userdata?.userType;
    if (!role) {
      try {
        await getuserdata();
        role = userdata?.userType;
      } catch {}
    }
    if (role === 'admin') return navigate('/admin-interface');
    if (role === 'faculty') return navigate('/faculty-interface');
    if (role === 'student') return navigate('/student-interface');
    return navigate('/'); // fallback
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const otp = readOtp();
    if (otp.length !== otpDigits || loading) {
      setMsg({ type: 'error', text: `Enter ${otpDigits}-digit OTP` });
      return;
    }
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/verifyaccount`, { otp });
      const data = res?.data;
      if (data?.success) {
        setMsg({ type: 'success', text: data?.message || 'Account verified' });
        await routeByRole();
      } else {
        setMsg({ type: 'error', text: data?.message || 'Invalid OTP' });
        inputRefs.current.forEach(el => el && (el.value = ''));
        inputRefs.current[0]?.focus();
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    if (resendIn > 0 || loading) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.post(`${backendurl}/sendverifyotp`);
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
          <button className="link" type="button" onClick={() => navigate('/about')}>About</button>
          <button className="link" type="button" onClick={() => navigate('/docs')}>Docs</button>
          <ThemeToggle />
        </nav>
      </header>

      <main className="main">
        <section className="hero glass">
          <div className="hero__text">
            <h1 className="hero__title">Verify account</h1>
            <p className="hero__sub">Enter the code sent to the registered email</p>
            <div className="hero__meta">
              <span className="pill">{weekday}</span>
              <span className="pill">{dateStr}</span>
            </div>
            <div className="hero__actions">
              <button className="glow-btn" type="button" onClick={() => navigate('/')}>Go to home</button>
              <button className="glow-btn" type="button" onClick={resendOtp} disabled={resendIn > 0 || loading}>
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
              </button>
            </div>
          </div>

          <div className="hero__panel">
            {msg.text ? <div className={`banner ${msg.type}`}>{msg.text}</div> : null}

            <form className="login-card glow-surface" onSubmit={handleSubmit} noValidate>
              <h2 className="login-title">Enter 6‑digit OTP</h2>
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
                <button className="submit glow-primary" type="submit" disabled={loading}>
                  {loading ? 'Verifying…' : 'Verify account'}
                </button>
               
              </div>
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
