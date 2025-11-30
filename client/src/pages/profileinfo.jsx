// src/pages/profileinfo.jsx
import React, { useEffect, useMemo, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AppContent } from '../context/appcontext';
import '../styles/Home.css';
import '../styles/profileinfo.css';

// Single source of truth for privileges (client-side)
const PRIVILEGE_MATRIX = {
  base: {
    can: [
      'Sign in to the admin portal',
      'View personal profile and session info',
      'View read‑only dashboards for assigned scope',
      'View published timetables for assigned scope',
      'Export reports created by the account holder',
      'Access support/help and documentation',
    ],
    cannot: [
      'Change global/system settings',
      'Modify solver weights or constraints',
      'Create/disable admin accounts',
      'Access secrets or API keys',
      'Perform bulk destructive operations',
      'Run the solver',
    ],
  },
  full: {
    can: [
      'Create/edit/disable faculty and student accounts (bulk import/export)',
      'Assign roles and accessibility to users',
      'Create/edit departments, courses, rooms, terms, calendars',
      'Change solver weights and constraints (hard/soft)',
      'Run/stop the timetable generator and rollback',
      'Approve, publish, and archive timetables',
      'Manage Exam Scheduler and Exam Timetables (system‑wide)',
      'Manage integrations, webhooks, and notifications',
      'Configure authentication/SSO and password policies',
      'Manage organization branding and system settings',
      'View organization‑wide analytics and sensitive metrics',
      'Access audit logs/history and restore backups',
    ],
    cannot: [
      'Perform infrastructure operations outside the app (e.g., cloud/database server admin)',
    ],
  },
  read_write: {
    can: [
      'Create/edit timetables within assigned scope',
      'Run the solver for assigned scope',
      'Propose timetable changes for approval',
      'Create/edit teachers, courses, rooms within scope',
      'Import/export data within assigned scope',
      'View analytics/dashboards for assigned scope (non‑sensitive)',
      'Manage Exam Scheduler and Exam Timetables within scope',
      'Generate and download reports for scope',
    ],
    cannot: [
      'Change global/system settings or solver weights globally',
      'Create/disable admin accounts or elevate roles',
      'Manage users or data outside assigned scope',
      'Change integrations, webhooks, or organization branding',
      'Access organization‑wide analytics or full audit logs',
      'Approve/publish timetables globally',
    ],
  },
  read_only: {
    can: [
      'View timetables and conflict reports for assigned scope',
      'View dashboards/analytics for assigned scope',
      'Download/export permitted read‑only reports/CSVs',
    ],
    cannot: [
      'Create/edit/delete data of any kind',
      'Run the solver or import data',
      'Manage users or roles',
      'Modify settings or integrations',
      'Approve/publish timetables',
      'Access sensitive analytics or audit logs',
    ],
  },
  restricted: {
    can: [
      'Sign in and view own timetable',
      'View announcements and help resources',
      'Download personal schedule',
      'Submit change requests via forms/workflows',
    ],
    cannot: [
      'View other users’ data or analytics',
      'Create/edit/delete any entities',
      'Run the solver or import/export',
      'Manage users or roles',
      'Change settings or integrations',
    ],
  },
};

function detailedPrivileges(role = 'Administrator', accessibility = 'full', { includeBase = true } = {}) {
  const acc = String(accessibility || '').toLowerCase();
  const base = includeBase ? PRIVILEGE_MATRIX.base : { can: [], cannot: [] };
  const level =
    acc === 'full' ? PRIVILEGE_MATRIX.full :
    acc === 'read_write' ? PRIVILEGE_MATRIX.read_write :
    acc === 'read_only' ? PRIVILEGE_MATRIX.read_only :
    PRIVILEGE_MATRIX.restricted;

  const can = Array.from(new Set([...(base.can || []), ...(level.can || [])]));
  const cannot = Array.from(new Set([...(base.cannot || []), ...(level.cannot || [])]));

  // Super roles inherit full capabilities
  if (String(role).toLowerCase().includes('super')) {
    (PRIVILEGE_MATRIX.full.can || []).forEach(item => { if (!can.includes(item)) can.push(item); });
  }
  return { can, cannot };
}

export default function ProfileInfo() {
  const navigate = useNavigate();
  const { backendurl } = useContext(AppContent);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    axios.defaults.withCredentials = true;
    const load = async () => {
      setLoading(true);
      setErr('');
      try {
        // GET /getuserdata returns the authenticated user merged with admin details (role, accessibility, phoneNo)
        const res = await axios.get(`${backendurl}/getuserdata`);
        if (res?.data?.success) {
          setData(res.data);
        } else {
          setErr(res?.data?.message || 'Failed to load user data');
        }
      } catch (e) {
        setErr(e?.response?.data?.message || e?.message || 'Network error');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [backendurl]);

  const view = useMemo(() => {
    const name = data?.userName || '-';
    const email = data?.email || '-';
    const userID = data?.userID || '-';
    const phoneNo = data?.phoneNo || '-';
    const created = data?.createdAt ? new Date(data.createdAt).toLocaleString() : '—';
    const role = data?.role || 'Administrator';
    const accessibility = data?.accessibility || 'full';
    const { can, cannot } = detailedPrivileges(role, accessibility, { includeBase: true });
    return { name, email, userID, phoneNo, created, role, accessibility, can, cannot };
  }, [data]);

  return (
    <div className="home profileinfo-shell" data-glow-accent="#22d3ee">
      <div className="bg">
        <div className="bg-gradient" />
        <div className="bg-grid" />
      </div>

      <header className="topbar profileinfo-topbar">
        <div className="brand" onClick={() => navigate('/admin-interface')}>
          <span className="brand__dot" />
          <span className="brand__name">Smart Timetable</span>
        </div>
        <nav className="topnav">
          <button className="link" onClick={() => navigate('/admin-interface')} type="button">Dashboard</button>
        </nav>
      </header>

      <main className="profileinfo-main">
        <section className="profileinfo-grid">
          <div className="card glow-surface">
            <h1 className="title">Profile information</h1>
            <p className="sub">Account holder details and access configuration</p>
            {loading && <div className="banner">Loading profile…</div>}
            {err && <div className="banner error">{err}</div>}

            {!loading && !err && (
              <div className="kv">
                <div className="row"><div className="k">Name</div><div className="v">{view.name}</div></div>
                <div className="row"><div className="k">Email</div><div className="v">{view.email}</div></div>
                <div className="row"><div className="k">Phone No</div><div className="v">{view.phoneNo}</div></div>
                <div className="row"><div className="k">User ID</div><div className="v">{view.userID}</div></div>
                <div className="row"><div className="k">Created at</div><div className="v">{view.created}</div></div>
                <div className="row"><div className="k">Role</div><div className="v">{view.role}</div></div>
                <div className="row"><div className="k">Accessibility</div><div className="v">{view.accessibility}</div></div>
              </div>
            )}
          </div>

          <div className="card glow-surface">
            <h2 className="title">Privileges</h2>
            <p className="sub">What this account can and cannot do</p>

            {!loading && !err && (
              <div className="priv-cols">
                <div className="priv-col">
                  <div className="pill pill-ok">Can</div>
                  <ul className="priv-list">
                    {view.can.map((p, i) => <li key={`can-${i}`} className="priv ok"> {p}</li>)}
                  </ul>
                </div>
                <div className="priv-col">
                  <div className="pill pill-no">Cannot</div>
                  <ul className="priv-list">
                    {view.cannot.map((p, i) => <li key={`no-${i}`} className="priv no">{p}</li>)}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
