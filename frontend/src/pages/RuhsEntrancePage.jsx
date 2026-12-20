import { useEffect, useState } from 'react';
import ContentVerificationNotice from '../components/ContentVerificationNotice.jsx';
import Icon from '../components/Icon.jsx';
import ProductCard from '../components/ProductCard.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { catalogApi } from '../services/catalogApi.js';
import './RuhsEntrancePage.css';

const plannedSubjects = [
  { slug: 'physics', name: 'Physics' },
  { slug: 'chemistry', name: 'Chemistry' },
  { slug: 'biology', name: 'Biology' },
];

export default function RuhsEntrancePage() {
  const [exam, setExam] = useState(null);
  const [products, setProducts] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError('');
    catalogApi.getExam('ruhs-bsc-nursing-entrance', { signal: controller.signal }).then(async (result) => {
      const examRecord = result.exam ?? null;
      if (!examRecord?.id && !examRecord?._id) throw Object.assign(new Error('The RUHS entrance catalogue is being prepared.'), { status: 404 });
      const catalogue = await catalogApi.listProducts({ examId: examRecord.id ?? examRecord._id, limit: 50, sort: 'newest' }, { signal: controller.signal });
      setExam(examRecord);
      setProducts(catalogue.items.filter((item) => item.resourceType !== 'mock-test'));
      setState('ready');
    }).catch((caught) => {
      if (caught?.name === 'AbortError') return;
      setExam(null);
      setProducts([]);
      if (caught?.status === 404) setState('preparing');
      else { setError(caught?.message || 'The entrance catalogue could not be loaded.'); setState('error'); }
    });
    return () => controller.abort();
  }, [retry]);

  const subjectProducts = (slug) => products.filter((item) => item.resourceType === 'question-bank-pdf' && item.subject?.slug === slug);
  const combo = products.filter((item) => item.resourceType === 'bundle');

  return <div className="site-shell"><SiteHeader />
    <main className="ruhs-entrance-page">
      <section className="hero-section" aria-labelledby="ruhs-entrance-title"><div className="page-width hero-layout">
        <div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" /> RUHS B.SC. NURSING ENTRANCE PREPARATION</p><h1 id="ruhs-entrance-title">Prepare with focus for <span>B.Sc. Nursing entrance.</span></h1><p className="hero-description">MEDNEXORA is an independent learning platform. It is not affiliated with RUHS and does not claim official syllabus coverage. Verified product details appear only after review and publication.</p><div className="ruhs-entrance-actions"><a className="course-primary-link" href="#subject-products">Explore subject resources <Icon name="arrowUpRight" size={16} /></a><a className="hero-text-link" href="/about">About the platform <Icon name="arrow" size={16} /></a></div></div>
        <div className="hero-visual" aria-label="Planned subject question-bank areas"><div className="visual-top-label"><span className="status-dot" /> CONTENT PREPARATION</div><div className="visual-main-card"><p className="planner-label">PLANNED SUBJECT AREAS</p>{plannedSubjects.map((subject) => <div className="planner-subject" key={subject.slug}><span className="subject-mark practice-mark"><Icon name="book" size={18} /></span><span><strong>{subject.name}</strong><small>{subjectProducts(subject.slug).length ? `${subjectProducts(subject.slug).length} published resource${subjectProducts(subject.slug).length === 1 ? '' : 's'}` : 'Question bank in preparation'}</small></span></div>)}<p className="ruhs-no-content">No syllabus detail, question, answer, or price is filled in as placeholder content.</p></div><div className="floating-note note-top"><Icon name="shield" size={16} /><span>Independent learning platform</span></div><div className="floating-note note-bottom"><span className="note-check">✓</span><span>Review status shown on listings</span></div><span className="visual-orbit visual-orbit-one" /><span className="visual-orbit visual-orbit-two" /></div>
      </div><div className="hero-bottom-rule"><span /> <span>RUHS B.SC. NURSING ENTRANCE · INDEPENDENT PREPARATION</span> <span /></div></section>

      <section className="section ruhs-syllabus-section" id="syllabus" aria-labelledby="ruhs-syllabus-title"><div className="page-width">
        <div className="section-heading"><div><p className="eyebrow">FREE PUBLIC REFERENCE</p><h2 id="ruhs-syllabus-title">Syllabus <span>references.</span></h2></div><p className="section-intro">Public reference material is shown separately from paid products. The supplied chapter list is not presented as a verified official RUHS syllabus.</p></div>
        <article className="ruhs-syllabus-card"><div className="ruhs-syllabus-card-copy"><p className="eyebrow">BIOLOGY · CLASS 11</p><h3>Biology – Class 11 Chapter List</h3><p>Chapter list provided for free educational reference. This list has not yet been independently verified as the complete official RUHS B.Sc. Nursing entrance syllabus.</p></div><a className="secondary-button ruhs-syllabus-link" href="/ruhs-bsc-nursing-entrance/syllabus/biology">View Biology chapter list <Icon name="arrowUpRight" size={16} /></a></article>
      </div></section>

      <section className="section ruhs-product-section" id="subject-products" aria-labelledby="ruhs-products-title"><div className="page-width"><div className="section-heading"><div><p className="eyebrow">SUBJECT QUESTION BANKS</p><h2 id="ruhs-products-title">Study by <span>subject area.</span></h2></div><p className="section-intro">Subject names are planned catalogue areas, not a statement of syllabus coverage. Content and price are shown only when an approved product is actually published.</p></div>
        {state === 'loading' && <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h3>Checking published entrance resources</h3><p>Loading the currently configured RUHS catalogue.</p></div>}
        {state === 'error' && <div className="catalog-state-panel" role="alert"><h3>Catalogue unavailable</h3><p>{error}</p><button className="secondary-button" type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button></div>}
        {state === 'preparing' && <div className="catalog-state-panel ruhs-empty-state"><h3>Verified product details are being prepared</h3><p>The RUHS entrance catalogue is not published in this environment. Physics, Chemistry and Biology question banks will appear here only after official source and rights review, content verification, and approved pricing. No questions or syllabus details are displayed as placeholders.</p></div>}
        {state === 'ready' && <div className="ruhs-subject-list">{plannedSubjects.map((subject) => { const resources = subjectProducts(subject.slug); return <section className="ruhs-subject-card" key={subject.slug}><div className="ruhs-subject-heading"><span className="subject-mark anatomy-mark"><Icon name="book" size={19} /></span><div><p className="eyebrow">PLANNED QUESTION-BANK AREA</p><h3>{subject.name}</h3></div></div>{resources.length ? <div className="product-grid">{resources.map((product) => <div key={product.id}><ContentVerificationNotice material={product} compact /><ProductCard product={product} /></div>)}</div> : <p>Question-bank content and pricing are in preparation. No syllabus topics or sample questions have been invented.</p>}</section>; })}</div>}
      </div></section>

      <section className="section ruhs-combo-section" aria-labelledby="ruhs-combo-title"><div className="page-width"><div className="section-heading"><div><p className="eyebrow">COMPLETE COMBO · PLANNED</p><h2 id="ruhs-combo-title">One combo for <span>all three subjects.</span></h2></div><p className="section-intro">The planned Complete Combo includes the three subject question banks and mock tests. It remains unavailable until approved content and pricing are published.</p></div>{combo.length ? <div className="product-grid">{combo.map((product) => <div key={product.id}><ContentVerificationNotice material={product} compact /><ProductCard product={product} /></div>)}</div> : <div className="ruhs-combo-note"><strong>Complete Combo is in preparation</strong><p>Physics + Chemistry + Biology question banks, with mock tests included. No stand-alone RUHS mock-test product or price is offered here.</p></div>}</div></section>
      {exam && <p className="ruhs-exam-disclaimer page-width">Catalogue configuration: {exam.name}. MEDNEXORA is an independent educational platform and does not claim RUHS endorsement or affiliation.</p>}
    </main><SiteFooter /></div>;
}
