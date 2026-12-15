import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import ContentVerificationNotice from '../components/ContentVerificationNotice.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { formatPricePaise } from '../data/catalog.js';
import { catalogApi } from '../services/catalogApi.js';
import './NursingSemesterPage.css';

function semesterLabel(number) {
  return number === 1 ? '1st' : number === 2 ? '2nd' : number === 3 ? '3rd' : `${number}th`;
}

function coursesForSubject(courses, subjectId) {
  const targetId = String(subjectId);
  return courses.filter((course) => course.subjects?.some((subject) => (
    String(subject?.id ?? subject?._id ?? subject) === targetId
  )));
}

function CourseCard({ course }) {
  const product = course.product ?? {};
  return (
    <article className="nursing-course-card">
      <div className="nursing-course-card-top">
        <span className="nursing-course-type">{course.courseType === 'crash-course' ? 'Crash course' : 'Video course'}</span>
        <span className="nursing-course-price">{product.isFree ? 'Free' : formatPricePaise(product.currentPricePaise)}</span>
      </div>
      <h3>{product.title || 'Published course'}</h3>
      <p>{product.description || 'Course details are being prepared.'}</p>
      <ContentVerificationNotice material={product} compact />
      <div className="nursing-course-meta">
        <span><Icon name="play" size={15} /> {course.lessonCount > 0 ? `${course.lessonCount} published lessons` : 'Lesson outline in progress'}</span>
        {course.durationMinutes > 0 && <span>{course.durationMinutes} min</span>}
      </div>
      {course.outline?.length > 0 && <ul className="nursing-course-outline">{course.outline.slice(0, 4).map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>}
      {course.modules?.length > 0 && <div className="nursing-course-modules"><strong>Course modules</strong><ul>{course.modules.slice(0, 4).map((module) => <li key={module.id}>{module.title}{module.lessons?.length ? ` · ${module.lessons.length} lessons` : ''}</li>)}</ul></div>}
      <a className="nursing-course-link" href={`/courses/${encodeURIComponent(course.id)}`}>Course details and access options <Icon name="arrowUpRight" size={16} /></a>
    </article>
  );
}

function SemesterState({ state, error, onRetry }) {
  if (state === 'loading') return <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h2>Loading published semester content</h2><p>Checking configured subjects and courses.</p></div>;
  if (state === 'error') return <div className="catalog-state-panel" role="alert"><h2>Semester catalogue unavailable</h2><p>{error}</p><button className="secondary-button" type="button" onClick={onRetry}>Try again</button></div>;
  return null;
}

export default function NursingSemesterPage({ programSlug = 'bsc-nursing', semesterNumber = 1 }) {
  const ordinal = semesterLabel(semesterNumber);
  const [catalogue, setCatalogue] = useState({ subjects: [], courses: [], program: null, semester: null });
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError('');
    setCatalogue({ subjects: [], courses: [], program: null, semester: null });
    catalogApi.getSemesterCatalog(programSlug, semesterNumber, { signal: controller.signal })
      .then((result) => { setCatalogue(result); setState('ready'); })
      .catch((caught) => {
        if (caught?.name === 'AbortError') return;
        if (caught?.status === 404 && caught?.message === 'The semester catalogue was not found.') {
          setCatalogue({ subjects: [], courses: [], program: null, semester: null });
          setState('ready');
          return;
        }
        setError(caught?.message || 'Published semester content could not be loaded.');
        setState('error');
      });
    return () => controller.abort();
  }, [programSlug, semesterNumber, retry]);

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="nursing-semester-page">
        <div className="page-width">
          <nav className="catalog-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span>{catalogue.program?.name || 'Academic programme'}</span><span>/</span><span aria-current="page">{catalogue.semester?.name || `${ordinal} Semester`}</span></nav>
          <section className="nursing-semester-hero" aria-labelledby="nursing-semester-title">
            <div className="nursing-semester-hero-copy">
              <p className="eyebrow"><span className="eyebrow-dot" /> {catalogue.program?.name?.toUpperCase() || programSlug.toUpperCase()} · SEMESTER {semesterNumber}</p>
              <h1 id="nursing-semester-title">Your {ordinal.toLowerCase()}-semester <span>learning space.</span></h1>
              <p>{catalogue.semester?.description || catalogue.program?.description || 'Browse subjects and learning resources configured by MEDNEXORA. Syllabus details and study materials appear only after they have been added and published.'}</p>
              <a className="nursing-semester-primary-link" href="#semester-subjects">Explore published subjects <Icon name="arrow" size={16} /></a>
            </div>
            <aside className="nursing-semester-overview" aria-labelledby="semester-overview-title">
              <p className="eyebrow">SEMESTER OVERVIEW</p>
              <h2 id="semester-overview-title">Built around published content</h2>
              <p>Course details, lesson outlines, study materials and practice options appear here when the content team publishes them.</p>
              <div className="nursing-overview-items"><span><Icon name="book" size={17} /> Subject catalogue</span><span><Icon name="play" size={17} /> Video courses</span><span><Icon name="file" size={17} /> Notes and practice</span></div>
            </aside>
          </section>

          {state !== 'ready' && <SemesterState state={state} error={error} onRetry={() => setRetry((value) => value + 1)} />}

          {state === 'ready' && <>
            <section id="semester-subjects" className="nursing-semester-section" aria-labelledby="semester-subjects-title">
              <div className="nursing-section-heading"><div><p className="eyebrow">CONFIGURED SUBJECTS</p><h2 id="semester-subjects-title">Subjects for <span>{ordinal} Semester.</span></h2></div><p>Only published subject records mapped to this semester are listed.</p></div>
              {catalogue.subjects.length ? <div className="nursing-subject-grid">{catalogue.subjects.map((subject) => (
                <article className="nursing-subject-card" key={subject.id}>
                  <span className="nursing-subject-index">{String(subject.sortOrder + 1).padStart(2, '0')}</span>
                  <h3>{subject.name}</h3>
                  <p>{subject.description || 'Subject information will be added by MEDNEXORA.'}</p>
                  <div className="nursing-subject-course-links">
                    <h4>Published courses</h4>
                    {coursesForSubject(catalogue.courses, subject.id).length ? (
                      <ul aria-label={`Published courses for ${subject.name}`}>
                        {coursesForSubject(catalogue.courses, subject.id).map((course) => (
                          <li key={course.id}>
                            <a href={`/courses/${encodeURIComponent(course.id)}`}>{course.product?.title || 'Published course'}</a>
                            <span>{course.product?.isFree ? 'Free' : formatPricePaise(course.product?.currentPricePaise)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <p>No published courses for this subject yet.</p>}
                  </div>
                  <div className="nursing-subject-actions">
                    <a href={`/study-material?academicSemesterId=${encodeURIComponent(subject.academicSemesterId)}&subjectId=${encodeURIComponent(subject.id)}`}>Notes and study materials</a>
                    <a href={`/practice?academicSemesterId=${encodeURIComponent(subject.academicSemesterId)}&subjectId=${encodeURIComponent(subject.id)}`}>Practice questions and MCQs</a>
                  </div>
                </article>
              ))}</div> : <div className="nursing-semester-empty"><span className="nursing-empty-mark"><Icon name="book" size={22} /></span><h3>Subject details are being prepared</h3><p>There are no published subjects for this semester yet. The content team is preparing the catalogue; material published before independent review will carry an unverified label.</p></div>}
            </section>

            <section className="nursing-semester-section nursing-courses-section" aria-labelledby="semester-courses-title">
              <div className="nursing-section-heading"><div><p className="eyebrow">COURSES &amp; ACCESS</p><h2 id="semester-courses-title">Published <span>courses.</span></h2></div><p>Pricing and enrollment options come from each course's existing catalogue product.</p></div>
              {catalogue.courses.length ? <div className="nursing-course-grid">{catalogue.courses.map((course) => <CourseCard key={course.id} course={course} />)}</div> : <div className="nursing-semester-empty nursing-course-empty"><h3>No published courses yet</h3><p>Video lectures and course access options will appear here after courses are configured and published.</p><a href="/study-material">Browse currently published study materials <Icon name="arrowUpRight" size={15} /></a></div>}
            </section>
          </>}
          <p className="nursing-catalogue-note"><Icon name="shield" size={16} /> Published material may be unverified and will be labeled clearly. MEDNEXORA does not claim the semester catalogue is complete. Paid purchases and checkout are currently unavailable.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
