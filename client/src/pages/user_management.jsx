// src/pages/user_management.jsx
import React, { useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/admininterface.css';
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
 



const ROLE_OPTIONS = [
  { value: 'superadmin', label: 'Super Admin' },
  { value: 'department_admin', label: 'Department Admin' },
  { value: 'exam_admin', label: 'Examination Admin' },
  { value: 'scheduler_admin', label: 'Scheduler Admin' },
];

const ACCESS_OPTIONS = [
  { value: 'full', label: 'Full Access' },
  { value: 'read_write', label: 'Read & Write' },
  { value: 'read_only', label: 'Read Only' },
  { value: 'restricted', label: 'Restricted' },
];

export default function UserManagement() {
  const { backendurl } = useContext(AppContent);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const navigate = useNavigate()

  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
      const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);



  // Add form
  const [form, setForm] = useState({
    userName: '',
    userID: '',
    email: '',
    phoneno: '',
    password: '',
    role: ROLE_OPTIONS[0].value,
    accessibility: ACCESS_OPTIONS[0].value,
  });

  // List + edit modal
  const [admins, setAdmins] = useState([]);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({
    _id: '',
    userName: '',
    email: '',
    phoneNo: '',
    role: ROLE_OPTIONS[0].value,
    accessibility: ACCESS_OPTIONS[0].value,
  });

  useEffect(() => {
    axios.defaults.withCredentials = true;
    fetchAdmins();
  }, []);

  async function fetchAdmins() {
    try {
      const res = await axios.get(`${backendurl}/admin/data/admins`, { withCredentials: true });
      setAdmins(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (e) {
      // surface error lightly
    }
  }

  const canSubmit = useMemo(() => {
    const { userName, userID, email, phoneno, password } = form;
    return (
      userName.trim() &&
      userID.trim() &&
      email.trim() &&
      phoneno.trim() &&
      password.trim() &&
      !loading
    );
  }, [form, loading]);

  function onAddChange(e) {
    const { name, value } = e.target;
    setForm((s) => ({ ...s, [name]: value }));
  }

  async function addAdmin(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        userName: form.userName.trim(),
        userID: form.userID.trim(),
        email: form.email.trim().toLowerCase(),
        phoneno: form.phoneno.trim(),
        password: form.password,
        role: form.role,
        accessibility: form.accessibility,
      };
      const res = await axios.post(`${backendurl}/addadmin`, payload, { withCredentials: true });
      if (res.data?.success) {
        setMsg({ type: 'success', text: res.data?.message || 'Admin added' });
        setForm({
          userName: '',
          userID: '',
          email: '',
          phoneno: '',
          password: '',
          role: ROLE_OPTIONS[0].value,
          accessibility: ACCESS_OPTIONS[0].value,
        });
        fetchAdmins();
      } else {
        setMsg({ type: 'error', text: res.data?.message || 'Failed to add' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Server error' });
    } finally {
      setLoading(false);
    }
  }

  function openEdit(a) {
    setEdit({
      _id: a._id,
      userName: a.userName || '',
      email: a.email || '',
      phoneNo: a.phoneNo || '',
      role: a.role || ROLE_OPTIONS[0].value,
      accessibility: a.accessibility || ACCESS_OPTIONS[0].value,
    });
    setEditOpen(true);
  }

  function onEditChange(e) {
    const { name, value } = e.target;
    setEdit((s) => ({ ...s, [name]: value }));
  }

  async function saveEdit() {
    if (!edit._id) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      // Only update editable fields; userID stays immutable here
      const updates = {
        userName: edit.userName.trim(),
        email: edit.email.trim().toLowerCase(),
        phoneNo: String(edit.phoneNo || '').trim(),
        role: edit.role,
        accessibility: edit.accessibility,
      };
      const res = await axios.put(
        `${backendurl}/admin/data/admins/${edit._id}`,
        updates,
        { withCredentials: true }
      );
      if (res.data?.success) {
        setMsg({ type: 'success', text: 'Admin updated' });
        setEditOpen(false);
        fetchAdmins();
      } else {
        setMsg({ type: 'error', text: res.data?.message || 'Update failed' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Server error' });
    } finally {
      setLoading(false);
    }
  }

  async function deleteAdmin(id) {
    if (!id) return;
    const ok = window.confirm('Delete this admin permanently?');
    if (!ok) return;
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await axios.delete(`${backendurl}/admin/data/admins/${id}`, { withCredentials: true });
      if (res.data?.success) {
        setMsg({ type: 'success', text: 'Admin deleted' });
        fetchAdmins();
      } else {
        setMsg({ type: 'error', text: res.data?.message || 'Delete failed' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.response?.data?.message || err?.message || 'Server error' });
    } finally {
      setLoading(false);
    }
  }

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
      <main className="container" style={{ paddingTop: 16, paddingBottom: 24, maxWidth: 1000 }}>
        <header className="glow-surface card" style={{ padding: 16, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, fontWeight: 700 }}>User Management</h2>
        </header>

        {/* Add Admin */}
        <section className="glow-surface card" style={{ padding: 18, marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Add Admin</h3>
          {msg.text ? (
            <div className={`banner ${msg.type === 'error' ? 'error' : msg.type === 'success' ? 'success' : ''}`} style={{ marginBottom: 12 }}>
              {msg.text}
            </div>
          ) : null}

          <form onSubmit={addAdmin}>
            <div className="grid two" style={{ gap: 12 }}>
              <div className="form-control">
                <label>Name</label>
                <input className="glow-input" name="userName" value={form.userName} onChange={onAddChange} placeholder="Full name" />
              </div>
              <div className="form-control">
                <label>User ID</label>
                <input className="glow-input" name="userID" value={form.userID} onChange={onAddChange} placeholder="ADMIN001" />
              </div>
              <div className="form-control">
                <label>Email</label>
                <input className="glow-input" name="email" type="email" value={form.email} onChange={onAddChange} placeholder="admin@institute.edu" />
              </div>
              <div className="form-control">
                <label>Phone</label>
                <input className="glow-input" name="phoneno" value={form.phoneno} onChange={onAddChange} placeholder="9876543210" />
              </div>
              <div className="form-control">
                <label>Password</label>
                <input className="glow-input" name="password" type="password" value={form.password} onChange={onAddChange} placeholder="Set password" />
              </div>
              <div className="form-control">
                <label>Role</label>
                <select className="glow-input" name="role" value={form.role} onChange={onAddChange}>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-control">
                <label>Accessibility</label>
                <select className="glow-input" name="accessibility" value={form.accessibility} onChange={onAddChange}>
                  {ACCESS_OPTIONS.map((a) => (
                    <option key={a.value} value={a.value}>{a.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button className="submit glow-primary" type="submit" disabled={!canSubmit || loading}>
                {loading ? 'Saving…' : 'Add Admin'}
              </button>
              <button
                className="glow-btn"
                type="button"
                onClick={() =>
                  setForm({
                    userName: '',
                    userID: '',
                    email: '',
                    phoneno: '',
                    password: '',
                    role: ROLE_OPTIONS[0].value,
                    accessibility: ACCESS_OPTIONS[0].value,
                  })
                }
                disabled={loading}
              >
                Reset
              </button>
            </div>
          </form>
        </section>

        {/* Admins table */}
        <section className="glow-surface card" style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0 }}>Existing Admins</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Access</th>
                  <th style={{ width: 160 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)' }}>No admins yet</td>
                  </tr>
                ) : (
                  admins.map((a) => (
                    <tr key={a._id}>
                      <td>{a.userID || '-'}</td>
                      <td>{a.userName || '-'}</td>
                      <td>{a.email || '-'}</td>
                      <td>{a.phoneNo || '-'}</td>
                      <td>{a.role || '-'}</td>
                      <td>{a.accessibility || '-'}</td>
                      <td>
                        <div style={{ display: 'inline-flex', gap: 8 }}>
                          <button className="glow-btn" type="button" onClick={() => openEdit(a)} disabled={loading}>Edit</button>
                          <button className="glow-btn" type="button" onClick={() => deleteAdmin(a._id)} disabled={loading}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Edit modal */}
        {editOpen && (
          <div
            role="dialog"
            aria-modal="true"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.44)',
              display: 'grid',
              placeItems: 'center',
              zIndex: 999,
            }}
            onClick={() => !loading && setEditOpen(false)}
          >
            <div
              className="glow-surface card"
              style={{ width: 'min(640px, 92vw)', padding: 18 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 style={{ marginTop: 0 }}>Edit Admin</h3>
              <div className="grid two" style={{ gap: 12 }}>
                <div className="form-control">
                  <label>Name</label>
                  <input className="glow-input" name="userName" value={edit.userName} onChange={onEditChange} />
                </div>
                <div className="form-control">
                  <label>Email</label>
                  <input className="glow-input" name="email" type="email" value={edit.email} onChange={onEditChange} />
                </div>
                <div className="form-control">
                  <label>Phone</label>
                  <input className="glow-input" name="phoneNo" value={edit.phoneNo} onChange={onEditChange} />
                </div>
                <div className="form-control">
                  <label>Role</label>
                  <select className="glow-input" name="role" value={edit.role} onChange={onEditChange}>
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-control">
                  <label>Accessibility</label>
                  <select className="glow-input" name="accessibility" value={edit.accessibility} onChange={onEditChange}>
                    {ACCESS_OPTIONS.map((a) => (
                      <option key={a.value} value={a.value}>{a.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button className="submit glow-primary" type="button" onClick={saveEdit} disabled={loading}>
                  {loading ? 'Saving…' : 'Save'}
                </button>
                <button className="glow-btn" type="button" onClick={() => setEditOpen(false)} disabled={loading}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
