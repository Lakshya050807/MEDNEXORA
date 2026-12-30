import { Fragment, useEffect, useState } from 'react';
import Icon from '../Icon.jsx';
import { adminApi } from '../../services/adminApi.js';

function formatDate(value) {
  if (!value) return 'No activity recorded';
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? '—' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function StudentCreationNotice() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [visited, setVisited] = useState({ name: false, email: false });
  const nameError = visited.name && name.trim().length < 2 ? 'Enter a name with at least two characters.' : '';
  const emailError = visited.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim()) ? 'Enter a valid email address.' : '';

  return (
    <section className="admin-editor-card admin-student-creation" aria-labelledby="admin-add-student-title">
      <div className="admin-editor-heading">
        <div><p className="eyebrow">STUDENT ACCOUNTS</p><h3 id="admin-add-student-title">Add Student</h3></div>
        <span className="admin-status-pill status-pending">Unavailable</span>
      </div>
      <p className="admin-student-creation-note" id="admin-add-student-note">Account creation is unavailable until the secure student activation workflow is implemented.</p>
      <form className="admin-resource-form" aria-describedby="admin-add-student-note" onSubmit={(event) => event.preventDefault()}>
        <div className="admin-form-grid">
          <label className="admin-field" htmlFor="admin-add-student-name">
            <span>Student name</span>
            <input id="admin-add-student-name" value={name} onChange={(event) => setName(event.target.value)} onBlur={() => setVisited((value) => ({ ...value, name: true }))} aria-invalid={Boolean(nameError)} aria-describedby={nameError ? 'admin-add-student-name-error' : undefined} />
            {nameError && <small className="admin-field-error" id="admin-add-student-name-error">{nameError}</small>}
          </label>
          <label className="admin-field" htmlFor="admin-add-student-email">
            <span>Email address</span>
            <input id="admin-add-student-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} onBlur={() => setVisited((value) => ({ ...value, email: true }))} aria-invalid={Boolean(emailError)} aria-describedby={emailError ? 'admin-add-student-email-error' : undefined} />
            {emailError && <small className="admin-field-error" id="admin-add-student-email-error">{emailError}</small>}
          </label>
        </div>
        <div className="admin-form-actions"><button className="admin-primary-button" type="submit" disabled>Add Student</button></div>
      </form>
    </section>
  );
}

function StudentDetails({ student }) {
  const rows = [
    ['Name', student.name], ['Email', student.email], ['Registered', formatDate(student.registeredAt)],
    ['Enrolled courses', student.enrolledCourseCount], ['Active purchases', student.activePurchases],
    ['Course progress records', student.courseProgressCount], ['Test attempts', student.testAttemptCount],
    ['Last activity', formatDate(student.lastActivityAt)],
  ];
  return <dl className="admin-student-details">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>;
}

export default function AdminStudentPanel() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    adminApi.list('students', { page, limit: 20, q: appliedSearch }, { signal: controller.signal })
      .then((result) => {
        setItems(result.items ?? []);
        setPagination(result.pagination ?? { page, pages: 0, total: (result.items ?? []).length });
      })
      .catch((requestError) => {
        if (requestError?.name !== 'AbortError') setError(requestError.message || 'Student accounts could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, appliedSearch, refresh]);

  return (
    <section className="admin-resource-panel" aria-labelledby="admin-students-title">
      <div className="admin-panel-heading"><div><h2 id="admin-students-title">Students</h2><p>Read-only account, purchase access, course progress, and test activity from current records.</p></div><button className="admin-quiet-button" type="button" onClick={() => setRefresh((value) => value + 1)}><Icon name="refresh" size={15} /> Refresh</button></div>
      <StudentCreationNotice />
      <div className="admin-list-card">
        <div className="admin-list-toolbar">
          <form className="admin-search-form" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedSearch(search.trim()); }}>
            <label className="sr-only" htmlFor="admin-student-search">Search students</label>
            <input id="admin-student-search" type="search" placeholder="Search by name or email…" value={search} onChange={(event) => setSearch(event.target.value)} />
            <button className="admin-quiet-button" type="submit"><Icon name="search" size={15} /> Search</button>
          </form>
          <span className="admin-student-total">{pagination.total} registered students</span>
        </div>
        {loading ? <div className="admin-state" role="status"><span className="loading-mark" /> Loading student accounts…</div>
          : error ? <div className="admin-state is-error" role="alert"><p>{error}</p><button className="admin-quiet-button" type="button" onClick={() => setRefresh((value) => value + 1)}>Try again</button></div>
            : !items.length ? <div className="admin-state"><Icon name="user" size={21} /><p>{appliedSearch ? 'No student accounts match this search.' : 'No student accounts have been registered yet.'}</p></div>
              : <div className="admin-table-scroll"><table className="admin-table admin-students-table"><thead><tr><th>Student</th><th>Registered</th><th>Enrolled courses</th><th>Active purchases</th><th>Course progress records</th><th>Test attempts</th><th>Last activity</th><th>Details</th></tr></thead><tbody>{items.map((student) => <Fragment key={student.id}>
                <tr><td><strong>{student.name}</strong><small>{student.email}</small></td><td data-label="Registered">{formatDate(student.registeredAt)}</td><td data-label="Enrolled courses">{student.enrolledCourseCount}</td><td data-label="Active purchases">{student.activePurchases}</td><td data-label="Course progress records">{student.courseProgressCount}</td><td data-label="Test attempts">{student.testAttemptCount}</td><td data-label="Last activity">{formatDate(student.lastActivityAt)}</td><td><button className="admin-quiet-button" type="button" aria-label={`${expandedId === student.id ? 'Hide' : 'View'} details for ${student.name}`} aria-expanded={expandedId === student.id} aria-controls={`student-details-${student.id}`} onClick={() => setExpandedId((current) => current === student.id ? null : student.id)}>{expandedId === student.id ? 'Hide details' : 'View details'}</button></td></tr>
                <tr className="admin-student-detail-row" id={`student-details-${student.id}`} hidden={expandedId !== student.id}><td colSpan={8}>{expandedId === student.id && <StudentDetails student={student} />}</td></tr>
              </Fragment>)}</tbody></table></div>}
        {!loading && !error && pagination.pages > 1 && <div className="admin-pagination"><span>Page {pagination.page} of {pagination.pages}</span><div><button className="admin-quiet-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="admin-quiet-button" type="button" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </div>
    </section>
  );
}
