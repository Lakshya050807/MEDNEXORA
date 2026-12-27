import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import './RuhsSyllabusIndexPage.css';

const syllabusReferences = [
  {
    href: '/ruhs-bsc-nursing-entrance/syllabus/biology',
    eyebrow: 'BIOLOGY · CLASS 11',
    title: 'Biology – Class 11 Chapter List',
    description: 'A source-based chapter list provided for free educational reference. It has not been independently verified as the complete official RUHS B.Sc. Nursing entrance syllabus.',
  },
  {
    href: '/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb',
    eyebrow: 'BIOLOGY · PHYSICS · CHEMISTRY · CLASS 12',
    title: 'Class 12 PCB Chapter List',
    description: 'Chapter lists reproduced from a supplied PDF. The source does not identify an education board and is not independently verified as an official or complete syllabus.',
  },
];

export default function RuhsSyllabusIndexPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="ruhs-syllabus-index-page">
        <section className="target-directory-hero">
          <div className="page-width">
            <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
              <a href="/">Home</a><span aria-hidden="true">/</span>
              <span aria-current="page">RUHS B.Sc. Nursing Entrance syllabus references</span>
            </nav>
            <p className="eyebrow">FREE PUBLIC EDUCATIONAL REFERENCES</p>
            <h1>RUHS B.Sc. Nursing Entrance <span>syllabus references.</span></h1>
            <p>These supplied chapter lists are offered for free reference. MEDNEXORA is independent and does not claim that either list is a complete, official RUHS syllabus.</p>
          </div>
        </section>

        <section className="section ruhs-syllabus-index-content" id="syllabus" aria-labelledby="ruhs-syllabus-index-heading">
          <div className="page-width">
            <div className="ruhs-syllabus-index-notice" role="note">These lists are based on supplied documents and have not been independently verified. Source wording may contain errors or incomplete entries; consult current official examination information.</div>
            <div className="section-heading">
              <div><p className="eyebrow">SYLLABUS REFERENCES</p><h2 id="ruhs-syllabus-index-heading">Choose a <span>chapter list.</span></h2></div>
              <p className="section-intro">Public reference pages only. They do not require an account or purchase.</p>
            </div>
            <div className="ruhs-syllabus-index-grid">
              {syllabusReferences.map((reference) => (
                <article className="ruhs-syllabus-index-card" key={reference.href}>
                  <p className="eyebrow">{reference.eyebrow}</p>
                  <h3>{reference.title}</h3>
                  <p>{reference.description}</p>
                  <a className="secondary-button" href={reference.href}>View chapter list <span aria-hidden="true">↗</span></a>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
