import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import './RuhsClass12PcbSyllabusPage.css';

// Source review remains pending for several supplied titles. Keep every Class 12 string verbatim until the PDF owner confirms corrections; Physics entry 14 is visibly truncated in the source.
const subjects = [
  {
    name: 'Biology',
    chapters: [
      'Reproduction in Flouring Plant',
      'Human Reproduction',
      'Reproduction Health',
      'Principal of Inheritance and Variation',
      'Molecular Basis of Inheritance',
      'EVOLUTION',
      'HUMAM HEALTH AMD INHERITANCE',
      'MICROBES IN HUMAN WELFARE',
      'BIOTECHNOLOGY:PRINCIPLE AND PROCESSES',
      'BIO TECHNOLOGY AND ITS APPLICATION',
      'ORGANISMS AND POPULATIONS',
      'ECOSYSTEM',
      'BIODIVERSITY AND CONSERVATION',
    ],
  },
  {
    name: 'Physics',
    chapters: [
      'Electric Charges and Fields',
      'Electrostatic Potential and Capacitance',
      'Current Electricity',
      'Moving Charges and Magnetism',
      'Magnetism and Matter',
      'Electromagnetic Induction (EMI)',
      'Alternating Current',
      'Electromagnetic Waves',
      'Ray Optics and Optical Instruments',
      'Wave Optics',
      'Dual Nature of Radiation and Matter',
      'Atoms',
      'Nuclei',
      'Semiconductor Electronics: Materials, Devices and Simple',
    ],
  },
  {
    name: 'Chemistry',
    chapters: [
      'SOLUTION',
      'ELECTROCHEMISTRY',
      'CHEMICAL KINETICS',
      'THE d and f-BLOCK ELEMENTS',
      'COORDINATION COMPOUNDS',
      'Haloalkanes and Haloarenes',
      'Alcohols, Phenols and Ethers',
      'Aldehydes, Ketones and Carboxylic Acids',
      'Amines',
      'Biomolecules',
    ],
  },
];

export default function RuhsClass12PcbSyllabusPage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="ruhs-class12-pcb-page">
        <section className="target-directory-hero">
          <div className="page-width">
            <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
              <a href="/">Home</a><span aria-hidden="true">/</span>
              <a href="/ruhs-bsc-nursing-entrance">RUHS B.Sc. Nursing Entrance</a><span aria-hidden="true">/</span>
              <a href="/ruhs-bsc-nursing-entrance#syllabus">Syllabus</a><span aria-hidden="true">/</span>
              <span aria-current="page">Class 12 PCB</span>
            </nav>
            <p className="eyebrow">FREE PUBLIC EDUCATIONAL REFERENCE</p>
            <h1>Class 12 PCB Chapter List</h1>
            <p>Biology, Physics and Chemistry titles are reproduced from the supplied reference PDF. The list retains the source wording and its incomplete final Physics entry.</p>
          </div>
        </section>

        <section className="section ruhs-class12-pcb-content" aria-label="Class 12 PCB chapter lists">
          <div className="page-width">
            <div className="ruhs-class12-pcb-notice" role="note">
              Chapter lists provided for free educational reference. The source PDF does not identify an education board. These lists have not been independently verified as an official or complete syllabus for any examination.
            </div>

            <div className="ruhs-class12-subjects">
              {subjects.map((subject) => {
                const sectionId = `class12-${subject.name.toLowerCase()}-heading`;
                return (
                  <section className="ruhs-class12-subject" key={subject.name} aria-labelledby={sectionId}>
                    <div className="ruhs-class12-subject-heading">
                      <p className="eyebrow">CLASS 12 · {subject.name.toUpperCase()}</p>
                      <h2 id={sectionId}>{subject.name}</h2>
                      <p>{subject.chapters.length} entries, shown in source order.</p>
                    </div>
                    <ol className="ruhs-class12-chapter-list" aria-label={`${subject.name} Class 12 chapter list`}>
                      {subject.chapters.map((chapter) => <li key={chapter}><span>{chapter}</span></li>)}
                    </ol>
                  </section>
                );
              })}
            </div>

            <p className="ruhs-class12-return"><a href="/ruhs-bsc-nursing-entrance#syllabus">Back to RUHS syllabus references</a></p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
