import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { Icon } from '../components/AppLayout'

const courses = [
  {
    id: 'creative-arts',
    name: 'Creative Arts',
    description: 'Explore visual communication, creative practice, and new ways to bring ideas to life.',
  },
  {
    id: 'fullstack-ai-web-development',
    name: 'Fullstack + AI Web Development',
    description: 'Learn to build web applications from the interface to the server, with AI tools.',
  },
  {
    id: 'data-annotation',
    name: 'Data Annotation',
    description: 'Build practical skills for preparing and labeling high-quality datasets.',
  },
  {
    id: 'data-analysis',
    name: 'Data Analysis',
    description: 'Discover patterns in data and communicate insights with confidence.',
  },
  {
    id: 'digital-marketing',
    name: 'Digital Marketing',
    description: 'Learn how digital campaigns connect organizations with their audiences.',
  },
]

const pageDetails = {
  assignments: {
    title: 'Assignments',
    description: 'Assignment instructions and due dates for your courses.',
    icon: 'clipboard',
    type: 'assignment',
    dateLabel: 'Due',
  },
  schedule: {
    title: 'Schedule',
    description: 'Upcoming class dates and locations for your courses.',
    icon: 'calendar',
    type: 'class',
    dateLabel: 'Class',
  },
  grades: {
    title: 'Grades',
    description: 'Your course results and feedback will be available here.',
    icon: 'chart',
  },
  resources: {
    title: 'Learning materials',
    description: 'Materials and links shared for your courses.',
    icon: 'folder',
    type: 'resource',
  },
  syllabus: {
    title: 'Course syllabus',
    description: 'Syllabus files, links, and other learning materials shared by your instructor.',
    icon: 'folder',
    type: 'syllabus',
  },
}

function CourseCatalog({ courseId, isInstructor = false }) {
  const visibleCourses = isInstructor ? courses.filter((course) => course.id === courseId) : courses

  return (
    <section className="student-courses" aria-labelledby="student-courses-title">
      <div className="student-section-heading">
        <div>
          <span className="eyebrow">{isInstructor ? 'YOUR TEACHING' : 'LEARN SOMETHING NEW'}</span>
          <h2 id="student-courses-title">{isInstructor ? 'Your assigned course' : 'Courses at Inua Jamii Campus'}</h2>
        </div>
        <span className="student-course-count">{visibleCourses.length} {visibleCourses.length === 1 ? 'course' : 'courses'}</span>
      </div>
      <div className="student-course-grid">
        {visibleCourses.map((course) => (
          <Link className={`student-course-card student-course-card-${courses.indexOf(course) + 1}`} key={course.id} to={`/courses/${course.id}`} aria-label={`Open ${course.name} syllabus`}>
            <div className="student-course-card-top">
              <span className="student-course-icon" aria-hidden="true">{String(courses.indexOf(course) + 1).padStart(2, '0')}</span>
              <span className="student-course-label">COURSE {String(courses.indexOf(course) + 1).padStart(2, '0')}</span>
            </div>
            <h3>{course.name}</h3>
            <p>{course.description}</p>
            <span className="student-course-note">{isInstructor ? 'Manage your course syllabus' : 'Click to view course syllabus'}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function StudentDashboardPage({ name }) {
  const firstName = name?.trim().split(/\s+/)[0] || 'there'

  return (
    <div className="page-stack student-page">
      <section className="student-welcome">
        <div>
          <span className="eyebrow light-eyebrow"><span /> YOUR LEARNING SPACE</span>
          <h1>Welcome back, {firstName}.</h1>
          <p>Find your next step and explore the courses offered at Inua Jamii Campus.</p>
        </div>
        <img className="student-welcome-mark" src="/inua-j-favicon.svg" alt="" aria-hidden="true" />
      </section>
      <CourseCatalog />
    </div>
  )
}

export function InstructorDashboardPage({ name, courseId }) {
  const firstName = name?.trim().split(/\s+/)[0] || 'there'

  return (
    <div className="page-stack student-page">
      <section className="student-welcome">
        <div>
          <span className="eyebrow light-eyebrow"><span /> YOUR TEACHING SPACE</span>
          <h1>Welcome back, {firstName}.</h1>
          <p>Manage your course materials, assignments, and upcoming classes.</p>
        </div>
        <img className="student-welcome-mark" src="/inua-j-favicon.svg" alt="" aria-hidden="true" />
      </section>
      <CourseCatalog courseId={courseId} isInstructor />
    </div>
  )
}

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function toDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function ScheduleCalendar({ items }) {
  const [month, setMonth] = useState(() => {
    const next = new Date()
    next.setDate(1)
    next.setHours(0, 0, 0, 0)
    return next
  })

  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const monthName = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)
  const firstDay = new Date(year, monthIndex, 1)
  const gridStart = new Date(year, monthIndex, 1 - firstDay.getDay())
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return date
  })
  const eventsByDay = items.reduce((calendar, item) => {
    if (!item.date) return calendar
    const key = toDateKey(item.date)
    if (!calendar[key]) calendar[key] = []
    calendar[key].push(item)
    return calendar
  }, {})

  function changeMonth(offset) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  return (
    <section className="panel schedule-calendar" aria-label="Class schedule calendar">
      <div className="panel-heading schedule-calendar-heading">
        <div><span className="eyebrow">CLASS CALENDAR</span><h3>{monthName}</h3></div>
        <div className="calendar-navigation">
          <button type="button" className="icon-button calendar-nav-button" onClick={() => changeMonth(-1)} aria-label="Previous month">‹</button>
          <button type="button" className="calendar-today-button" onClick={() => {
            const today = new Date()
            setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
          }}>Today</button>
          <button type="button" className="icon-button calendar-nav-button" onClick={() => changeMonth(1)} aria-label="Next month">›</button>
        </div>
      </div>
      <div className="calendar-weekdays" aria-hidden="true">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-grid">
        {days.map((date) => {
          const key = toDateKey(date)
          const dayEvents = eventsByDay[key] || []
          const today = toDateKey(new Date()) === key
          return (
            <div className={`calendar-day ${date.getMonth() !== monthIndex ? 'calendar-day-outside' : ''} ${today ? 'calendar-day-today' : ''}`} key={key}>
              <span className="calendar-day-number">{date.getDate()}</span>
              <div className="calendar-events">
                {dayEvents.map((event) => (
                  <span className="calendar-event" key={event.id} title={`${event.title}${event.location ? ` · ${event.location}` : ''}`}>
                    <span>{event.title}</span>
                    {event.location && <small>{event.location}</small>}
                  </span>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function LearningContentSection({ page, user, courseId }) {
  const details = pageDetails[page]
  const isInstructor = user?.role?.name?.toLowerCase() === 'instructor'
  const isSyllabus = details.type === 'syllabus'
  const fileInput = useRef(null)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [loadedContentKey, setLoadedContentKey] = useState(null)
  const [saving, setSaving] = useState(false)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [form, setForm] = useState({ title: '', description: '', url: '', date: '', location: '' })
  const activeCourseId = courseId || user?.courseId
  const courseName = courses.find((course) => course.id === activeCourseId)?.name
  const contentKey = `${details.type || ''}:${activeCourseId || ''}`
  const loading = Boolean(details.type) && loadedContentKey !== contentKey

  useEffect(() => {
    if (!details.type) return

    let active = true
    api.get('/learning/content', { params: { type: details.type, ...(activeCourseId ? { courseId: activeCourseId } : {}) } })
      .then(({ data }) => {
        if (active) {
          setItems(data.items)
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoadedContentKey(contentKey)
      })

    return () => { active = false }
  }, [details.type, activeCourseId, contentKey])

  useEffect(() => () => {
    if (preview?.url) window.URL.revokeObjectURL(preview.url)
  }, [preview?.url])

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      let payload
      let endpoint = '/learning/content'
      let config
      if (isSyllabus) {
        payload = new FormData()
        payload.append('title', form.title)
        payload.append('description', form.description)
        payload.append('url', form.url)
        if (file) payload.append('file', file)
        endpoint = '/learning/syllabus'
        config = { headers: { 'Content-Type': 'multipart/form-data' } }
      } else {
        payload = {
          ...form,
          type: details.type,
          date: details.type === 'resource' ? undefined : form.date,
          url: details.type === 'resource' ? form.url : undefined,
          location: details.type === 'class' ? form.location : undefined,
        }
      }
      const { data } = await api.post(endpoint, payload, config)
      setItems((current) => [...current, data.item].sort((a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt)))
      setForm({ title: '', description: '', url: '', date: '', location: '' })
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function removeItem(item) {
    try {
      await api.delete(`/learning/content/${item.id}`)
      setItems((current) => current.filter((entry) => entry.id !== item.id))
      setError('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  async function previewFile(item) {
    try {
      const { data } = await api.get(item.fileUrl, { responseType: 'blob' })
      setPreview({
        id: item.id,
        title: item.title,
        mimeType: item.mimeType || data.type,
        url: window.URL.createObjectURL(data),
      })
      setError('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  async function downloadFile(item) {
    try {
      const { data } = await api.get(item.fileUrl, { responseType: 'blob' })
      const downloadUrl = window.URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = item.originalFileName || item.title
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1000)
      setError('')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  if (!details.type) {
    return (
      <section className="panel student-coming-soon">
        <span className="student-coming-soon-icon"><Icon name={details.icon} size={24} /></span>
        <h2>{details.title} will appear here</h2>
        <p>{details.description}</p>
      </section>
    )
  }

  return (
    <div className="learning-content-stack">
      {isInstructor && (
        <form className="panel learning-editor" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <div><span className="eyebrow">TEACHING TOOLS</span><h3>{isSyllabus ? 'Add syllabus content' : `Add ${details.title.toLowerCase().replace(/s$/, '')}`}</h3></div>
            {courseName && <span className="role-pill">{courseName}</span>}
          </div>
          <div className="learning-editor-fields">
            <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength="120" required /></label>
            <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="2000" rows="3" /></label>
            {(details.type === 'resource' || isSyllabus) && <label>{isSyllabus ? 'Material link (optional)' : 'Material link'}<input type="url" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} required={details.type === 'resource'} placeholder="https://..." /></label>}
            {isSyllabus && <label>File (optional)<input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.mov,.mp3,.m4a,.wav,.txt,.doc,.docx,.ppt,.pptx" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span className="field-note">PDF, image, video, audio, text, Word, or PowerPoint; up to 250 MB. Add a file, a link, or both.</span></label>}
            {details.type !== 'resource' && <label>{details.type === 'class' ? 'Class date and time' : 'Due date'}<input type="datetime-local" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>}
            {details.type === 'class' && <label>Location<input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} maxLength="120" placeholder="Room or meeting link" /></label>}
          </div>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <div className="learning-editor-actions"><button className="button button-primary" disabled={saving}>{saving ? 'Saving…' : `Share ${details.title.toLowerCase().replace(/s$/, '')}`}</button></div>
        </form>
      )}
      {page === 'schedule' && <ScheduleCalendar items={items} />}
      {!isInstructor && error && <div className="form-alert" role="alert">{error}</div>}
      <section className="panel learning-list">
        <div className="panel-heading">
          <div><span className="eyebrow">{isInstructor ? 'YOUR COURSE' : 'COURSE UPDATES'}</span><h3>{details.title}</h3></div>
          <span className="count-chip">{items.length}</span>
        </div>
        {loading ? <div className="table-message"><span className="spinner" /> Loading {details.title.toLowerCase()}</div> : items.length === 0 ? (
          <div className="empty-state compact-empty"><div className="empty-mark"><Icon name={details.icon} /></div><strong>No {details.title.toLowerCase()} yet</strong><span>{isInstructor ? 'Add an item above to share it with students.' : 'Your instructors have not shared anything here yet.'}</span></div>
        ) : (
          <div className="learning-item-list">
            {items.map((item) => (
              <article className="learning-item" key={item.id}>
                <div className="learning-item-copy">
                  <strong>{item.title}</strong>
                  {item.description && <p>{item.description}</p>}
                  {!isInstructor && <span className="learning-course-name">{courses.find((course) => course.id === item.courseId)?.name || 'Course'}</span>}
                  {item.date && <span className="learning-item-date">{details.dateLabel}: {formatDate(item.date)}{item.location ? ` · ${item.location}` : ''}</span>}
                  {item.url && <a href={item.url} target="_blank" rel="noreferrer">Open learning material</a>}
                  {item.fileUrl && <div className="learning-file-actions"><button className="learning-file-link" type="button" onClick={() => previewFile(item)}>View file on this page</button><button className="learning-file-link" type="button" onClick={() => downloadFile(item)}>Download {item.originalFileName || 'file'}</button></div>}
                </div>
                {isInstructor && <button className="row-action row-action-danger" type="button" onClick={() => removeItem(item)}>Remove</button>}
              </article>
            ))}
          </div>
        )}
      </section>
      {preview && (
        <section className="panel syllabus-preview" aria-label={`${preview.title} preview`}>
          <div className="panel-heading">
            <div><span className="eyebrow">COURSE MATERIAL</span><h3>{preview.title}</h3></div>
            <button className="row-action" type="button" onClick={() => setPreview(null)}>Close preview</button>
          </div>
          {preview.mimeType === 'application/pdf' ? <iframe className="syllabus-preview-frame" title={preview.title} src={preview.url} /> :
            preview.mimeType.startsWith('image/') ? <img className="syllabus-preview-image" src={preview.url} alt={preview.title} /> :
              preview.mimeType.startsWith('video/') ? <video className="syllabus-preview-media" src={preview.url} controls /> :
                preview.mimeType.startsWith('audio/') ? <audio className="syllabus-preview-audio" src={preview.url} controls /> :
                  preview.mimeType.startsWith('text/') ? <iframe className="syllabus-preview-frame" title={preview.title} src={preview.url} /> :
                    <div className="empty-state compact-empty"><strong>Preview not available</strong><span>This file type can be downloaded but cannot be displayed in the browser.</span></div>}
        </section>
      )}
    </div>
  )
}

export function StudentSectionPage({ page }) {
  const { user } = useAuth()
  const { courseId } = useParams()

  if (page === 'courses') {
    const isInstructor = user?.role?.name?.toLowerCase() === 'instructor'
    return (
      <div className="page-stack student-page">
        <section className="page-intro">
          <div>
            <span className="eyebrow">{isInstructor ? 'YOUR TEACHING' : 'YOUR LEARNING'}</span>
            <h1>{isInstructor ? 'My Course' : 'My Courses'}</h1>
            <p>{isInstructor ? 'View the course assigned to you.' : 'Explore the courses offered at Inua Jamii Campus.'}</p>
          </div>
        </section>
        <CourseCatalog courseId={user?.courseId} isInstructor={isInstructor} />
      </div>
    )
  }

  if (page === 'syllabus') {
    const course = courses.find((entry) => entry.id === courseId)
    const isInstructor = user?.role?.name?.toLowerCase() === 'instructor'
    if (!course || (isInstructor && user.courseId !== courseId)) {
      return <section className="panel student-coming-soon"><h2>Course not available</h2><p>This course is not available for your account.</p><Link className="text-link" to="/courses">Back to courses</Link></section>
    }

    return (
      <div className="page-stack student-page">
        <section className="page-intro">
          <div>
            <span className="eyebrow">{isInstructor ? 'YOUR TEACHING' : 'COURSE MATERIALS'}</span>
            <h1>{course.name}</h1>
            <p>{pageDetails.syllabus.description}</p>
          </div>
          <Link className="button button-secondary" to="/courses">Back to courses</Link>
        </section>
        <LearningContentSection page="syllabus" user={user} courseId={courseId} />
      </div>
    )
  }

  const details = pageDetails[page]

  return (
    <div className="page-stack student-page">
      <section className="page-intro">
        <div>
          <span className="eyebrow">{user?.role?.name?.toLowerCase() === 'instructor' ? 'YOUR TEACHING' : 'YOUR LEARNING'}</span>
          <h1>{details.title}</h1>
          <p>{details.description}</p>
        </div>
      </section>
      <LearningContentSection page={page} user={user} />
    </div>
  )
}
