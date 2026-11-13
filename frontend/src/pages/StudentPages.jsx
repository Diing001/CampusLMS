import { Icon } from '../components/AppLayout'

const courses = [
  {
    name: 'Creative Arts',
    description: 'Explore visual communication, creative practice, and new ways to bring ideas to life.',
  },
  {
    name: 'Fullstack + AI Web Development',
    description: 'Learn to build web applications from the interface to the server, with AI tools.',
  },
  {
    name: 'Data Annotation',
    description: 'Build practical skills for preparing and labeling high-quality datasets.',
  },
  {
    name: 'Data Analysis',
    description: 'Discover patterns in data and communicate insights with confidence.',
  },
  {
    name: 'Digital Marketing',
    description: 'Learn how digital campaigns connect organizations with their audiences.',
  },
]

const pageDetails = {
  assignments: {
    title: 'Assignments',
    description: 'Assignment details and due dates will be available here.',
    icon: 'clipboard',
  },
  schedule: {
    title: 'Schedule',
    description: 'Your class and learning schedule will be available here.',
    icon: 'calendar',
  },
  grades: {
    title: 'Grades',
    description: 'Your course results and feedback will be available here.',
    icon: 'chart',
  },
  resources: {
    title: 'Resources',
    description: 'Learning materials and course resources will be available here.',
    icon: 'folder',
  },
}

function CourseCatalog() {
  return (
    <section className="student-courses" aria-labelledby="student-courses-title">
      <div className="student-section-heading">
        <div>
          <span className="eyebrow">LEARN SOMETHING NEW</span>
          <h2 id="student-courses-title">Courses at Arel Campus</h2>
        </div>
        <span className="student-course-count">{courses.length} courses</span>
      </div>
      <div className="student-course-grid">
        {courses.map((course, index) => (
          <article className={`student-course-card student-course-card-${index + 1}`} key={course.name}>
            <div className="student-course-card-top">
              <span className="student-course-icon" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <span className="student-course-label">COURSE {String(index + 1).padStart(2, '0')}</span>
            </div>
            <h3>{course.name}</h3>
            <p>{course.description}</p>
            <span className="student-course-note">Course information coming soon</span>
          </article>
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
          <p>Find your next step and explore the courses offered at Arel Campus.</p>
        </div>
        <div className="student-welcome-mark" aria-hidden="true">A</div>
      </section>
      <CourseCatalog />
    </div>
  )
}

export function StudentSectionPage({ page }) {
  if (page === 'courses') {
    return (
      <div className="page-stack student-page">
        <section className="page-intro">
          <div>
            <span className="eyebrow">YOUR LEARNING</span>
            <h1>My Courses</h1>
            <p>Explore the courses offered at Arel Campus.</p>
          </div>
        </section>
        <CourseCatalog />
      </div>
    )
  }

  const details = pageDetails[page]

  return (
    <div className="page-stack student-page">
      <section className="page-intro">
        <div>
          <span className="eyebrow">YOUR LEARNING</span>
          <h1>{details.title}</h1>
          <p>{details.description}</p>
        </div>
      </section>
      <section className="panel student-coming-soon">
        <span className="student-coming-soon-icon"><Icon name={details.icon} size={24} /></span>
        <h2>{details.title} will appear here</h2>
        <p>{details.description}</p>
      </section>
    </div>
  )
}
