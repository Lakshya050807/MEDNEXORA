import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import './RuhsClass12PcbSyllabusPage.css';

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
            <p>Biology, Physics, and Chemistry chapter titles reproduced from the supplied reference PDF. Source wording is retained, including incomplete text.</p>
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

            <aside className="ruhs-class12-source-notes" aria-labelledby="class12-source-notes-heading">
              <h2 id="class12-source-notes-heading">Source wording notes</h2>
              <p>The titles above are not silently corrected or completed. These entries may need source-owner review:</p>
              <ul>
                <li>Biology 1: “Flouring” appears to be a spelling issue; it is retained as printed.</li>
                <li>Biology 3 and 4 are retained as “Reproduction Health” and “Principal of Inheritance and Variation.”</li>
                <li>Biology 9 retains “PRINCIPLE” exactly as printed; the source owner should confirm the wording.</li>
                <li>Biology 7 contains “HUMAM” and “AMD” as printed; both are flagged for review.</li>
                <li>Physics 14 ends at “Simple” in the supplied PDF. No missing wording has been added.</li>
              </ul>
            </aside>

            <p className="ruhs-class12-return"><a href="/ruhs-bsc-nursing-entrance#syllabus">Back to RUHS syllabus references</a></p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
