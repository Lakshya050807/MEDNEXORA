import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import './RuhsBiologySyllabusPage.css';

const chapterTitles = [
  'The Living World',
  'Biological Classification',
  'Plant Kingdom',
  'Animal Kingdom',
  'Morphology of Flowering Plants',
  'Anatomy of Flowering Plants',
  'Structural Organisation Animals',
  'Cell : The Fundamental Unit of Life',
  'Biomolecules',
  'Cell Cycle and Cell Division',
  'Photosynthesis in Higher Plants',
  'Respiration in Plants',
  'Plant Growth and Development',
  'Respiration and Exchange of Gases',
  'Body Fuids and Circulation',
  'Excretory Product and Their Elimination',
  'Locomotion and Movement',
  'Neural Control and Co-ordination',
  'Chemical Co-ordinatino and Integration',
];

export default function RuhsBiologySyllabusPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="ruhs-biology-syllabus-page">
        <section className="target-directory-hero">
          <div className="page-width">
            <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
              <a href="/">Home</a><span aria-hidden="true">/</span>
              <a href="/ruhs-bsc-nursing-entrance">RUHS B.Sc. Nursing Entrance</a><span aria-hidden="true">/</span>
              <a href="/ruhs-bsc-nursing-entrance#syllabus">Syllabus</a><span aria-hidden="true">/</span>
              <span aria-current="page">Biology</span>
            </nav>
            <p className="eyebrow">FREE PUBLIC EDUCATIONAL REFERENCE</p>
            <h1>Biology – Class 11 Chapter List</h1>
            <p>The chapter wording below is reproduced from the supplied reference document. No topics or descriptions have been added.</p>
          </div>
        </section>

        <section className="section ruhs-biology-syllabus-content" aria-labelledby="biology-syllabus-heading">
          <div className="page-width">
            <div className="ruhs-syllabus-notice" role="note">
              Chapter list provided for free educational reference. This list has not yet been independently verified as the complete official RUHS B.Sc. Nursing entrance syllabus.
            </div>
            <div className="section-heading ruhs-biology-syllabus-heading">
              <div><p className="eyebrow">BIOLOGY · CLASS 11</p><h2 id="biology-syllabus-heading">Chapter list</h2></div>
              <p className="section-intro">19 chapter titles, shown as supplied.</p>
            </div>
            <ol className="ruhs-biology-chapter-list" aria-label="Biology Class 11 chapter list">
              {chapterTitles.map((title) => <li key={title}><span>{title}</span></li>)}
            </ol>
            <aside className="ruhs-source-wording-notes" aria-labelledby="ruhs-source-wording-heading">
              <h2 id="ruhs-source-wording-heading">Source wording notes</h2>
              <p>The chapter entries above retain the supplied wording. These apparent spelling issues are identified separately and have not been corrected in the list:</p>
              <ul>
                <li>Chapter 15: “Fuids” appears to be a spelling error.</li>
                <li>Chapter 19: “Co-ordinatino” appears to contain a letter transposition.</li>
              </ul>
              <p>Chapter 7 and Chapter 16 may also need source-owner review for wording; they are displayed exactly as supplied.</p>
            </aside>
            <p className="ruhs-syllabus-return"><a href="/ruhs-bsc-nursing-entrance#syllabus">Back to RUHS syllabus references</a></p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
