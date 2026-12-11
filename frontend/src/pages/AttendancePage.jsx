import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'

function todayKey() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function AttendancePage() {
  const { user } = useAuth()
  const [date, setDate] = useState(todayKey)
  const [students, setStudents] = useState([])
  const [statuses, setStatuses] = useState({})
  const [query, setQuery] = useState('')
  const [loadedDate, setLoadedDate] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const loading = loadedDate !== date

  useEffect(() => {
    let active = true
    api.get('/attendance', { params: { date } })
      .then(({ data }) => {
        if (!active) return
        setStudents(data.students)
        setStatuses(Object.fromEntries(data.students.map((student) => [student.id, student.status || ''])))
        setError('')
        setSaved('')
      })
      .catch((requestError) => {
        if (active) {
          setError(getErrorMessage(requestError))
          setSaved('')
        }
      })
      .finally(() => {
        if (active) setLoadedDate(date)
      })
    return () => { active = false }
  }, [date])

  async function saveAttendance() {
    setSaving(true)
    setError('')
    setSaved('')
    try {
      const records = students
        .filter((student) => statuses[student.id])
        .map((student) => ({ studentId: student.id, status: statuses[student.id] }))
      await api.post('/attendance', { date, records })
      setSaved('Attendance saved successfully.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  function setAll(status) {
    setStatuses(Object.fromEntries(students.map((student) => [student.id, status])))
  }

  const filteredStudents = students.filter((student) =>
    `${student.name} ${student.email}`.toLowerCase().includes(query.toLowerCase()),
  )
  const presentCount = students.filter((student) => statuses[student.id] === 'present').length
  const absentCount = students.filter((student) => statuses[student.id] === 'absent').length

  if (user?.role?.name?.toLowerCase() !== 'instructor') {
    return <section className="panel empty-state"><strong>Attendance unavailable</strong><span>This component is available only to instructors.</span></section>
  }

  return (
    <div className="page-stack student-page">
      <section className="page-intro">
        <div>
          <span className="eyebrow">CLASS MANAGEMENT</span>
          <h1>Attendance</h1>
          <p>Mark student presence or absence for the selected date.</p>
        </div>
        <label className="attendance-date-field">Date<input type="date" value={date} onChange={(event) => { setError(''); setSaved(''); setDate(event.target.value) }} /></label>
      </section>

      {error && <div className="form-alert" role="alert">{error}</div>}
      {saved && <div className="fee-success" role="status">{saved}</div>}

      <section className="attendance-summary" aria-label="Attendance summary">
        <article><span>Registered students</span><strong>{students.length}</strong></article>
        <article className="attendance-present"><span>Present</span><strong>{presentCount}</strong></article>
        <article className="attendance-absent"><span>Absent</span><strong>{absentCount}</strong></article>
        <article><span>Not marked</span><strong>{students.length - presentCount - absentCount}</strong></article>
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="table-title"><h2>Student register</h2><span className="count-chip">{filteredStudents.length}</span></div>
          <div className="attendance-toolbar-actions">
            <label className="search-field"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search students" aria-label="Search students" /></label>
            <button className="button button-secondary" type="button" onClick={() => setAll('present')} disabled={loading || !students.length}>Mark all present</button>
            <button className="button button-secondary" type="button" onClick={() => setAll('absent')} disabled={loading || !students.length}>Mark all absent</button>
          </div>
        </div>
        {loading ? (
          <div className="table-message"><span className="spinner" /> Loading students</div>
        ) : filteredStudents.length === 0 ? (
          <div className="empty-state compact-empty"><strong>No students found</strong><span>No registered student accounts match this view.</span></div>
        ) : (
          <div className="table-scroll">
            <table className="data-table attendance-table">
              <thead><tr><th>STUDENT</th><th>COURSE</th><th>ACCOUNT</th><th>ATTENDANCE</th></tr></thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td><div className="table-person"><div className="person-avatar">{student.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div className="person-info"><strong>{student.name}</strong><span>{student.email}</span></div></div></td>
                    <td>{student.courseId || 'All courses'}</td>
                    <td><span className={`status-pill ${student.isActive ? 'status-active' : 'status-inactive'}`}><span />{student.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div className="attendance-status-options">
                        <button type="button" className={`attendance-status ${statuses[student.id] === 'present' ? 'attendance-status-present' : ''}`} onClick={() => setStatuses((current) => ({ ...current, [student.id]: 'present' }))}>Present</button>
                        <button type="button" className={`attendance-status ${statuses[student.id] === 'absent' ? 'attendance-status-absent' : ''}`} onClick={() => setStatuses((current) => ({ ...current, [student.id]: 'absent' }))}>Absent</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="attendance-save-bar"><button className="button button-primary" type="button" onClick={saveAttendance} disabled={saving || loading || !students.length}>{saving ? 'Saving...' : 'Save attendance'}</button></div>
      </section>
    </div>
  )
}
