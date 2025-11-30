// src/pages/ImportExport.jsx
import React, { useMemo, useRef, useState, useContext, useEffect } from 'react';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/importexport.css';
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
  { key: 'academic', label: 'Academic' },
  { key: 'physical', label: 'Physical' },
  { key: 'faculty', label: 'Faculty' },
  { key: 'students', label: 'Students' },
];

const HEADERS = {
  academic: ['department','course','specialisation','semester','subject','subjectID','lab_or_theory','credit_score','hours'],
  physical: ['campus','block','floor','room','roomID','theory_or_lab','room_capacity','subjects_can_taken'],
  faculty: ['name','email','phoneno','facultyID','department','preferred_subjects','preferred_timing','qualification','role'],
  students: ['name','email','phoneno','department','course','specialisation','section','slot','enrollment_year','studentID','elective_subject'],
};

function csvTemplate(headers) {
  const blob = new Blob([headers.join(',') + '\n'], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'template.csv'; a.click();
  URL.revokeObjectURL(url);
}

export default function ImportExport() {
  const { backendurl } = useContext(AppContent);

  const [tab, setTab] = useState('faculty');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState({ headers: [], rows: [] });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [editRow, setEditRow] = useState(null);
  const [search, setSearch] = useState('');

  const navigate = useNavigate()

  const fileRef = useRef(null);
  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
        const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);
  

  useEffect(() => {
    axios.defaults.withCredentials = true;
  }, []);

  const expected = useMemo(() => HEADERS[tab] || [], [tab]);

  const fetchData = async () => {
    try {
      const res = await axios.get(`${backendurl}/admin/data/${tab}`);
      setItems(res?.data?.data || []);
    } catch (e) {
      // non-blocking
    }
  };

  useEffect(() => {
    fetchData();
    setEditRow(null);
    setMsg({ type: '', text: '' });
  }, [tab]);

  const onPick = (e) => {
    setMsg({ type: '', text: '' });
    const f = e.target.files?.[0];
    setFile(f || null);
    setPreview({ headers: [], rows: [] });
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter(Boolean).slice(0, 21);
      const headers = (lines[0] || '').split(',').map(h => h.trim());
      const rows = lines.slice(1).map(line => line.split(',').map(c => c.trim()));
      setPreview({ headers, rows });
    };
    reader.readAsText(f);
  };

  const validate = () => {
    const got = preview.headers.map(h => h.toLowerCase());
    const need = expected.map(h => h.toLowerCase());
    const missing = need.filter(h => !got.includes(h));
    return { ok: missing.length === 0, missing };
  };

  const upload = async () => {
    if (!file) return setMsg({ type: 'error', text: 'Choose a CSV file first' });
    const { ok, missing } = validate();
    if (!ok) return setMsg({ type: 'error', text: `Missing headers: ${missing.join(', ')}` });

    setLoading(true);
    try {
      const fd = new FormData(); fd.append('file', file);
      const res = await axios.post(`${backendurl}/admin/import/${tab}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const d = res?.data;
      if (d?.success) {
        setMsg({ type: 'success', text: d?.message || 'Imported successfully' });
        setFile(null); setPreview({ headers: [], rows: [] }); if (fileRef.current) fileRef.current.value = '';
        await fetchData();
      } else {
        setMsg({ type: 'error', text: d?.message || 'Import failed' });
      }
    } catch (e) {
      setMsg({ type: 'error', text: e?.response?.data?.message || e?.message || 'Network error' });
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = async () => {
    try {
      const res = await axios.get(`${backendurl}/admin/export/${tab}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = `${tab}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMsg({ type: 'error', text: e?.response?.data?.message || e?.message || 'Export failed' });
    }
  };

  // Derive table headers; hide __v; keep _id first and make it read-only
  const headersForList = useMemo(() => {
    const s = new Set();
    items.forEach(it => Object.keys(it).forEach(k => k !== '__v' && s.add(k)));
    const order = Array.from(s);
    const idx = order.indexOf('_id');
    if (idx > 0) {
      order.splice(idx, 1);
      order.unshift('_id');
    }
    return order;
  }, [items]);

  const startEdit = (row) => setEditRow(row);
  const cancelEdit = () => setEditRow(null);

  const saveEdit = async () => {
    if (!editRow?._id) return;
    try {
      const { _id, __v, ...payload } = editRow || {};
      const res = await axios.put(`${backendurl}/admin/data/${tab}/${editRow._id}`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });
      const updated = res?.data?.data;
      setItems(prev => prev.map(it => (it._id === updated._id ? updated : it)));
      setEditRow(null);
      setMsg({ type: 'success', text: 'Saved changes' });
    } catch (e) {
      setMsg({ type: 'error', text: e?.response?.data?.message || e?.message || 'Save failed' });
    }
  };

  const removeRow = async (row) => {
    if (!row?._id) return;
    try {
      await axios.delete(`${backendurl}/admin/data/${tab}/${row._id}`);
      setItems(prev => prev.filter(it => it._id !== row._id));
      setMsg({ type: 'success', text: 'Deleted' });
    } catch (e) {
      setMsg({ type: 'error', text: e?.response?.data?.message || e?.message || 'Delete failed' });
    }
  };
  const rowText = (r) => Object.values(r ?? {})
  .map(v => Array.isArray(v) ? v.join(' ') : String(v ?? ''))
  .join(' ')
  .toLowerCase();

const q = search.trim().toLowerCase();
const shownItems = q ? items.filter(r => rowText(r).includes(q)) : items;

  return (
    <div className="home importexport-shell">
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

      <main className="ie-main">
        {msg.text ? (
          <div className={`banner ${msg.type === 'error' ? 'error' : 'success'}`}>{msg.text}</div>
        ) : null}

        <div className="ie-layout">
          <aside className="ie-nav">
            {TABS.map(t => (
              <button
                key={t.key}
                className={`tab ${tab === t.key ? 'active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </aside>

          <section className="ie-content">
            <div className="panel">
              <h4 className="title">Upload {tab}</h4>
              <p className="sub">Upload a CSV with headers shown below; re‑upload merges with existing data.</p>
              <div className="chips">
                <span className="pill title">Required headers</span>
                {(HEADERS[tab] || []).map(h => (<span key={h} className="chip">{h}</span>))}
              </div>

              <div className="row">
                <input ref={fileRef} className="file" type="file" accept=".csv" onChange={onPick} />
                <button className="submit" onClick={upload} disabled={loading}>
                  {loading ? 'Uploading…' : 'Upload & Merge'}
                </button>
                <button className="quick" onClick={() => csvTemplate(HEADERS[tab] || [])}>Download template</button>
                <button className="quick" onClick={exportCSV}>Export CSV</button>
              </div>

              {preview.headers.length > 0 && (
                <>
                  <p className="hint" style={{ marginTop: 10 }}>Preview (first 20 rows)</p>
                  <div className="table-wrap">
                    <table className="ie-table">
                      <thead>
                        <tr>{preview.headers.map(h => (<th key={h}>{h}</th>))}</tr>
                      </thead>
                      <tbody>
                        {preview.rows.map((r, i) => (
                          <tr key={i}>{r.map((c, j) => (<td key={j}>{c}</td>))}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="panel">
              <h4 className="title">{tab} data</h4>
              <p className="sub">Click edit to modify cells inline; use A|B|C for array fields.</p>
              <div className="ie-search" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
  <input
    className="ss-input"
    placeholder="Search in table..."
    value={search}
    onChange={(e) => setSearch(e.target.value)}
    style={{
      padding: '10px 12px',
      borderRadius: 10,
      border: '1px solid var(--border)',
      background: 'var(--bg)',
      color: 'var(--text)',
      width: 280,
      minWidth: 160
    }}
  />
  {search && <button className="quick" onClick={() => setSearch('')}>Clear</button>}
  <span className="muted" style={{ marginLeft: 8 }}>{shownItems.length} shown</span>
</div>
              <div className="table-wrap">
                <table className="ie-table">
                  <thead>
                    <tr>
                      {headersForList.map(h => (<th key={h}>{h}</th>))}
                      <th>actions</th>
                    </tr>
                  </thead>
            <tbody>
  {loading && <tr><td colSpan={headersForList.length + 1}>Loading…</td></tr>}
  {!loading && shownItems.length === 0 && (
    <tr><td colSpan={headersForList.length + 1}>No records found.</td></tr>
  )}
  {!loading && shownItems.map((row, i) => (
    <tr key={row._id || i}>
      {headersForList.map((h) => (
        <td key={h} className="clamp">
          {Array.isArray(row[h]) ? row[h].join(' | ') : String(row[h] ?? '')}
        </td>
      ))}
      <td style={{ whiteSpace: 'nowrap' }}>
        <button className="quick">edit</button>{' '}
        <button className="quick">delete</button>
      </td>
    </tr>
  ))}
</tbody>
                </table>
              </div>
              {items.length === 0 && <p className="hint" style={{ marginTop: 8 }}>No records found.</p>}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
