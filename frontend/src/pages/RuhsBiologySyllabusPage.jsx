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
  'Structural Organisation in Animals',
  'Cell: The Fundamental Unit of Life',
  'Biomolecules',
  'Cell Cycle and Cell Division',
  'Photosynthesis in Higher Plants',
  'Respiration in Plants',
  'Plant Growth and Development',
  'Respiration and Exchange of Gases',
  'Body Fluids and Circulation',
  'Excretory Products and their Elimination',
  'Locomotion and Movement',
  'Neural Control and Co-ordination',
  'Chemical Coordination and Integration',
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
            <p>Explore the Class 11 Biology chapter titles in this free educational reference.</p>
          </div>
        </section>

        <section className="section ruhs-biology-syllabus-content" aria-labelledby="biology-syllabus-heading">
          <div className="page-width">
            <div className="ruhs-syllabus-notice" role="note">
              Use this chapter list for study planning. Consult official examination notices for current entrance requirements.
            </div>
            <div className="section-heading ruhs-biology-syllabus-heading">
              <div><p className="eyebrow">BIOLOGY · CLASS 11</p><h2 id="biology-syllabus-heading">Chapter list</h2></div>
              <p className="section-intro">19 chapter titles for reference.</p>
            </div>
            <ol className="ruhs-biology-chapter-list" aria-label="Biology Class 11 chapter list">
              {chapterTitles.map((title) => <li key={title}><span>{title}</span></li>)}
            </ol>
            <p className="ruhs-syllabus-return"><a href="/ruhs-bsc-nursing-entrance#syllabus">Back to RUHS syllabus references</a></p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
