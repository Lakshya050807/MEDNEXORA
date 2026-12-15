import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { catalogApi } from '../services/catalogApi.js';
import './NursingSemesterPage.css';

export default function HomePage() {
  const [catalogue, setCatalogue] = useState({ subjects: [], courses: [] });
  const [catalogueState, setCatalogueState] = useState('loading');
  const [catalogueError, setCatalogueError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setCatalogueState('loading');
    setCatalogueError('');
    catalogApi.getSemesterCatalog('bsc-nursing', 1, { signal: controller.signal })
      .then((result) => {
        setCatalogue({ subjects: result.subjects ?? [], courses: result.courses ?? [] });
        setCatalogueState('ready');
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        if (error?.status === 404 && error?.message === 'The semester catalogue was not found.') {
          setCatalogue({ subjects: [], courses: [] });
          setCatalogueState('ready');
          return;
        }
        setCatalogueError('The published Semester 1 catalogue could not be reached. Please try again.');
        setCatalogueState('error');
      });
    return () => controller.abort();
  }, [retryCount]);

  const subjectCount = catalogue.subjects.length;
  const courseCount = catalogue.courses.length;

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="nursing-semester-page">
        <div className="page-width">
          <section className="nursing-semester-hero" aria-labelledby="home-title">
            <div className="nursing-semester-hero-copy">
              <p className="eyebrow"><span className="eyebrow-dot" /> MEDNEXORA · B.SC. NURSING</p>
              <h1 id="home-title">Start with <span>1st Semester.</span></h1>
              <p>A focused learning space for B.Sc. Nursing students. The Semester 1 catalogue shows only academic content configured and published by the MEDNEXORA team.</p>
              <a className="nursing-semester-primary-link" href="/bsc-nursing/semester-1">Explore Semester 1 <Icon name="arrow" size={16} /></a>
            </div>
            <aside className="nursing-semester-overview" aria-labelledby="launch-status-title">
              <p className="eyebrow">SEMESTER 1 CATALOGUE</p>
              <h2 id="launch-status-title">Verified content only</h2>
              <p>Subjects, lessons, notes and practice resources appear after they are added and published by an administrator.</p>
              <div className="nursing-overview-items" aria-live="polite">
                {catalogueState === 'loading' ? <span><Icon name="book" size={16} /> Checking published catalogue</span> : catalogueState === 'error' ? <span><Icon name="shield" size={16} /> Catalogue temporarily unavailable</span> : <>
                  <span><Icon name="book" size={16} /> {subjectCount} published subject{subjectCount === 1 ? '' : 's'}</span>
                  <span><Icon name="play" size={16} /> {courseCount} published course{courseCount === 1 ? '' : 's'}</span>
                </>}
              </div>
            </aside>
          </section>

          <section className="nursing-semester-section" id="semester-subjects" aria-labelledby="catalogue-title">
            <div className="nursing-section-heading">
              <div>
                <p className="eyebrow">B.SC. NURSING · 1ST SEMESTER</p>
                <h2 id="catalogue-title">Your learning catalogue</h2>
              </div>
              <p>Only published, administrator-managed course information is displayed here.</p>
            </div>
            {catalogueState === 'loading' ? (
              <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h3>Checking the published catalogue</h3><p>Loading configured Semester 1 subjects and courses.</p></div>
            ) : catalogueState === 'error' ? (
              <div className="catalog-state-panel" role="alert"><h3>Catalogue temporarily unavailable</h3><p>{catalogueError}</p><button className="secondary-button" type="button" onClick={() => setRetryCount((count) => count + 1)}>Try again</button></div>
            ) : subjectCount === 0 && courseCount === 0 ? (
              <div className="nursing-semester-empty" role="status"><span className="nursing-empty-mark"><Icon name="book" size={20} /></span><h3>Semester 1 content is being prepared</h3><p>Subjects and learning materials will appear here after the MEDNEXORA team adds and publishes them. Published material will be labeled if it has not been independently verified; no syllabus or study material is being invented.</p><a className="nursing-course-link" href="/bsc-nursing/semester-1">Open the Semester 1 catalogue <Icon name="arrowUpRight" size={16} /></a></div>
            ) : (
              <div className="nursing-semester-empty" role="status"><span className="nursing-empty-mark"><Icon name="checklist" size={20} /></span><h3>Published Semester 1 content is available</h3><p>The catalogue currently contains {subjectCount} published subject{subjectCount === 1 ? '' : 's'} and {courseCount} published course{courseCount === 1 ? '' : 's'}.</p><a className="nursing-course-link" href="/bsc-nursing/semester-1">Browse published content <Icon name="arrowUpRight" size={16} /></a></div>
            )}
            <p className="nursing-catalogue-note"><Icon name="shield" size={16} /> Student registration and paid course purchases remain unavailable until the owner-approved launch requirements are complete.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
