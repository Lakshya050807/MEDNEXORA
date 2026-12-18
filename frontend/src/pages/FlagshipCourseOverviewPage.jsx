import Icon from '../components/Icon.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import SiteFooter from '../components/SiteFooter.jsx';

export default function FlagshipCourseOverviewPage() {
  return (
    <div className="site-shell">
      <SiteHeader activePage="courses" />
      <main className="flagship-overview-page">
        <div className="page-width">
          <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
            <a href="/">Home</a><span>/</span><a href="/courses">Courses</a><span>/</span><span aria-current="page">Course Overview</span>
          </nav>
          <section className="flagship-overview-state" aria-labelledby="course-preparation-title">
            <p className="eyebrow">B.SC. NURSING LEARNING</p>
            <h1 id="course-preparation-title">Course content is being prepared</h1>
            <p>Approved course details will appear after the MEDNEXORA team has added and published the content. No course subjects or materials are listed here yet.</p>
            <a className="course-secondary-link" href="/bsc-nursing/semester-1"><Icon name="arrow" size={16} /> View Semester 1 catalogue</a>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
