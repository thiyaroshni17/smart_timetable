// // src/pages/ToDoList.jsx
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { AppContent } from '../context/appcontext';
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
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button className="toggle" onClick={toggle} aria-label="Toggle theme" title="Toggle theme" style={{outline:"none"}}>
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}
 
export default function ToDoList() {
  const { backendurl } = useContext(AppContent);
  const navigate = useNavigate();
  const weekday = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date()), []);
      const dateStr = useMemo(() => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date()), []);

  const [todos, setTodos] = useState([]);
  const [newText, setNewText] = useState('');
  const [loading, setLoading] = useState(false);

  // edit state with original text for perfect cancel
  const [edit, setEdit] = useState({ id: null, text: '', original: '' });
  const isEditing = useMemo(() => Boolean(edit.id), [edit.id]);

  useEffect(() => {
    axios.defaults.withCredentials = true;
    fetchTodos();
  }, []);

  async function fetchTodos() {
    setLoading(true);
    try {
      const res = await axios.get(`${backendurl}/todos`);
      if (res.data?.success) setTodos(res.data.data || []);
    } catch {}
    setLoading(false);
  }

  async function addTodo() {
    if (!newText.trim()) return;
    setLoading(true);
    try {
      await axios.post(`${backendurl}/todos`, { text: newText.trim(), completed: false });
      setNewText('');
      await fetchTodos();
    } catch {}
    setLoading(false);
  }

  // Optimistic toggle so strike-through appears immediately
  async function toggleCompleted(todo) {
    const nextCompleted = !todo.completed;
    const prev = todos;
    setTodos((list) => list.map((t) => (t._id === todo._id ? { ...t, completed: nextCompleted } : t)));
    try {
      await axios.put(`${backendurl}/todos/${todo._id}`, { completed: nextCompleted });
    } catch {
      // revert on failure
      setTodos(prev);
    }
  }

  function startEdit(todo) {
    setEdit({ id: todo._id, text: todo.text, original: todo.text });
  }

  async function saveEdit() {
    if (!edit.id) return;
    const trimmed = edit.text.trim();
    if (!trimmed || trimmed === edit.original) {
      setEdit({ id: null, text: '', original: '' });
      return;
    }
    setLoading(true);
    try {
      await axios.put(`${backendurl}/todos/${edit.id}`, { text: trimmed });
      setEdit({ id: null, text: '', original: '' });
      await fetchTodos();
    } catch {}
    setLoading(false);
  }

  function cancelEdit() {
    setEdit({ id: null, text: '', original: '' });
  }

  async function deleteTodo(id) {
    setLoading(true);
    try {
      await axios.delete(`${backendurl}/todos/${id}`);
      await fetchTodos();
    } catch {}
    setLoading(false);
  }

  // autosize textarea
  const taRef = useRef(null);
  useEffect(() => {
    if (taRef.current) {
      taRef.current.style.height = '0px';
      taRef.current.style.height = taRef.current.scrollHeight + 'px';
    }
  }, [edit.text, isEditing]);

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


      <main className="container" style={{ maxWidth: 760 }}>
        <div className="glow-surface card" style={{ padding: 18 }}>
          <h3 style={{ margin: '0 0 14px' }}>To‑Do List</h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 12, marginBottom: 16 }}>
            <input
              className="glow-input"
              placeholder="Add new task..."
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  addTodo();
                }
              }}
              disabled={loading}
            />
            <button className="submit glow-primary" onClick={addTodo} disabled={loading || !newText.trim()} type="button">
              Add
            </button>
          </div>

          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
            {todos.map((todo) => {
              const isRowEditing = edit.id === todo._id;
              return (
                <li
                  key={todo._id}
                  style={{
                    border: '1px solid var(--border)',
                    background: 'var(--bg-soft)',
                    borderRadius: 12,
                    padding: 12,
                    display: 'grid',
                    gridTemplateColumns: '24px 1fr auto',
                    alignItems: 'start',
                    gap: 10
                  }}
                >
                  <input
                    type="checkbox"
                    checked={todo.completed}
                    onChange={() => toggleCompleted(todo)}
                    disabled={loading}
                    style={{ marginTop: 4 }}
                  />

                  <div style={{ minWidth: 0 }}>
                    {isRowEditing ? (
                      <textarea
                        ref={taRef}
                        className="glow-input"
                        style={{
                          width: '100%',
                          resize: 'none',
                          overflow: 'hidden',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          overflowWrap: 'anywhere',
                          lineHeight: 1.4
                        }}
                        rows={1}
                        value={edit.text}
                        onChange={(e) => setEdit((s) => ({ ...s, text: e.target.value }))}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                            e.preventDefault();
                            saveEdit();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelEdit();
                          }
                        }}
                        placeholder="Edit task..."
                        disabled={loading}
                      />
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          overflowWrap: 'anywhere',
                          lineHeight: 1.45,
                          textDecoration: todo.completed ? 'line-through' : 'none',
                          opacity: todo.completed ? 0.8 : 1
                        }}
                      >
                        {todo.text}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'inline-flex', gap: 8 }}>
                    {isRowEditing ? (
                      <>
                        <button className="glow-btn" onClick={saveEdit} disabled={loading} type="button">
                          Save
                        </button>
                        <button className="glow-btn" onClick={cancelEdit} disabled={loading} type="button">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button className="glow-btn" onClick={() => startEdit(todo)} disabled={loading} type="button">
                          Edit
                        </button>
                        <button className="glow-btn" onClick={() => deleteTodo(todo._id)} disabled={loading} type="button">
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {!loading && todos.length === 0 && (
            <p style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 10 }}>No items yet.</p>
          )}
          {loading && <p style={{ textAlign: 'center', marginTop: 10 }}>Loading…</p>}
        </div>
      </main>
    </div>
  );
}
