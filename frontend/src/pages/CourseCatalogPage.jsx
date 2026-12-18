import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import ContentVerificationNotice from '../components/ContentVerificationNotice.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { formatPricePaise } from '../data/catalog.js';
import { courseApi } from '../services/courseApi.js';

function CourseCard({ course }) {
  const product = course.product ?? {};
  return (
    <article className="course-catalog-card">
      <a className="course-card-art" href={`/courses/${encodeURIComponent(course.id)}`}>
        {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt="" loading="lazy" /> : <span className="course-card-placeholder"><Icon name="play" size={30} /></span>}
        <span className="course-type-chip">{course.courseType === 'crash-course' ? 'Crash course' : 'Recorded course'}</span>
      </a>
      <div className="course-card-copy">
        <p className="eyebrow">{course.category || course.exam?.name || 'MEDNEXORA learning'}</p>
        <h2><a href={`/courses/${encodeURIComponent(course.id)}`}>{product.title || 'Published course'}</a></h2>
        <ContentVerificationNotice material={product} compact />
        <p>{product.description || 'A structured course with lessons organized by module.'}</p>
        <div className="course-card-meta">{course.lessonCount > 0 ? <span><Icon name="play" size={15} /> {course.lessonCount} lessons</span> : <span>Course outline in progress</span>}{course.durationMinutes && <span>{course.durationMinutes} min</span>}</div>
        {course.subjects?.length > 0 && <div className="course-subject-tags">{course.subjects.slice(0, 3).map((subject) => <span key={subject.id}>{subject.name || 'Subject'}</span>)}</div>}
        <div className="course-card-footer"><strong>{product.isFree ? 'Free' : formatPricePaise(product.currentPricePaise)}</strong><a className="course-link-button" href={`/courses/${encodeURIComponent(course.id)}`}>View course <Icon name="arrow" size={15} /></a></div>
      </div>
    </article>
  );
}

export default function CourseCatalogPage() {
  const [courseType, setCourseType] = useState('all');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError('');
    courseApi.list({ courseType: courseType === 'all' ? undefined : courseType, q: search.trim(), limit: 24 }, { signal: controller.signal })
      .then((result) => { setItems(result.items ?? []); setState('ready'); })
      .catch((requestError) => {
        if (requestError?.name === 'AbortError') return;
        setError(requestError.message || 'Courses could not be loaded.');
        setState('error');
      });
    return () => controller.abort();
  }, [courseType, search, retry]);

  return (
    <div className="site-shell">
      <SiteHeader activePage="courses" />
      <main className="course-catalog-page">
        <div className="page-width">
          <nav className="catalog-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><span aria-current="page">Courses</span></nav>
          <section className="course-catalog-hero">
          <div><p className="eyebrow"><span className="eyebrow-dot" /> MEDNEXORA LEARNING</p><h1>Published <span>learning courses.</span></h1><p>Published course details and resources appear here with a clear label showing whether their content has been reviewed.</p></div>
            <a className="course-secondary-link" href="/my-courses"><Icon name="play" size={17} /> Continue learning</a>
          </section>
          <div className="course-catalog-toolbar">
            <label className="course-search-field"><Icon name="search" size={18} /><span className="sr-only">Search courses</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search courses or subjects" /></label>
            <label className="course-type-filter"><span className="sr-only">Course type</span><select value={courseType} onChange={(event) => setCourseType(event.target.value)}><option value="all">All course types</option><option value="video-course">Recorded courses</option><option value="crash-course">Crash courses</option></select></label>
          </div>
          {state === 'loading' && <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h2>Loading published courses</h2><p>Checking the configured course catalogue.</p></div>}
          {state === 'error' && <div className="catalog-state-panel" role="alert"><h2>Courses are unavailable</h2><p>{error}</p><button className="secondary-button" type="button" onClick={() => setRetry((value) => value + 1)}>Try again <Icon name="arrow" size={15} /></button></div>}
          {state === 'ready' && items.length > 0 && <div className="course-catalog-grid">{items.map((course) => <CourseCard key={course.id} course={course} />)}</div>}
          {state === 'ready' && items.length === 0 && <div className="empty-results"><span className="empty-icon"><Icon name="play" size={25} /></span><h2>No published courses yet</h2><p>MEDNEXORA will list courses here after course information is added and published. Each resource will show whether its content has been independently reviewed.</p><button className="secondary-button" type="button" onClick={() => { setSearch(''); setCourseType('all'); }}>Clear filters</button></div>}
          <p className="course-access-note"><Icon name="shield" size={16} /> Paid lessons require an active course entitlement. A secure signed video provider must be configured before paid playback is enabled.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
