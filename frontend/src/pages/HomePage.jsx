import { useEffect, useMemo, useState } from 'react';
import CategoryCard from '../components/CategoryCard.jsx';
import Icon from '../components/Icon.jsx';
import ProductCard from '../components/ProductCard.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { categories } from '../data/catalog.js';
import { catalogApi } from '../services/catalogApi.js';
import './NursingSemesterPage.css';

function scrollToFeatured() {
  requestAnimationFrame(() => document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function browseSearch(event, searchText) {
  event.preventDefault();
  const query = searchText.trim();
  window.location.assign(query ? `/study-material?q=${encodeURIComponent(query)}` : '/study-material');
}

export default function HomePage() {
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [materials, setMaterials] = useState([]);
  const [targetExams, setTargetExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [catalogState, setCatalogState] = useState('loading');
  const [retryCount, setRetryCount] = useState(0);
  const [semesterCatalogue, setSemesterCatalogue] = useState({ subjects: [], courses: [] });
  const [semesterState, setSemesterState] = useState('loading');
  const [semesterRetryCount, setSemesterRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setCatalogState('loading');
    Promise.all([
      catalogApi.listProducts({ limit: 50, sort: 'newest' }, { signal: controller.signal }),
      catalogApi.listExams({ signal: controller.signal }),
      catalogApi.listSubjects(undefined, { signal: controller.signal }),
    ]).then(([catalogue, exams, availableSubjects]) => {
      setMaterials(catalogue.items);
      setTargetExams(exams);
      setSubjects(availableSubjects);
      setCatalogState('ready');
    }).catch((error) => {
      if (error?.name !== 'AbortError') setCatalogState('error');
    });
    return () => controller.abort();
  }, [retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    setSemesterState('loading');
    catalogApi.getSemesterCatalog('bsc-nursing', 1, { signal: controller.signal })
      .then((catalogue) => {
        setSemesterCatalogue({ subjects: catalogue.subjects ?? [], courses: catalogue.courses ?? [] });
        setSemesterState('ready');
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        if (error?.status === 404) {
          setSemesterCatalogue({ subjects: [], courses: [] });
          setSemesterState('preparing');
          return;
        }
        setSemesterState('error');
      });
    return () => controller.abort();
  }, [semesterRetryCount]);

  const filteredMaterials = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase();
    return materials.filter((material) => {
      const category = categories.find((item) => item.id === activeCategory);
      const matchesCategory = activeCategory === 'all' || category?.resourceTypes.includes(material.resourceType);
      const searchableText = [material.title, material.subjectName, material.examName, material.categoryLabel, ...(material.keywords ?? [])].join(' ').toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [activeCategory, materials, searchText]);

  const mockTests = materials.filter((item) => ['mock-test', 'practice-paper'].includes(item.resourceType));
  const coursesAndBundles = materials.filter((item) => ['video-course', 'crash-course', 'bundle'].includes(item.resourceType));
  const freeResources = materials.filter((item) => item.isFree);
  const selectCategory = (categoryId) => {
    setActiveCategory(categoryId);
    setSearchText('');
  };

  const showAllMaterials = () => {
    setActiveCategory('all');
    setSearchText('');
  };

  const updateSearch = (value) => {
    setSearchText(value);
    setActiveCategory('all');
  };

  return (
    <div className="site-shell">
      <SiteHeader />

      <main>
        <section className="hero-section" id="home" aria-labelledby="hero-title">
          <div className="page-width hero-layout">
            <div className="hero-copy">
              <p className="eyebrow"><span className="eyebrow-dot" /> RUHS B.SC. NURSING ENTRANCE</p>
              <h1 id="hero-title">Prepare for the RUHS <span>B.Sc. Nursing entrance.</span></h1>
              <p className="hero-description">Browse published study resources and free, source-based chapter lists. Each listing shows its publication and content-review status.</p>

              <form className="hero-search" role="search" onSubmit={(event) => browseSearch(event, searchText)}>
                <Icon name="search" size={21} />
                <label className="sr-only" htmlFor="resource-search">Search published subjects and learning resources</label>
                <input
                  id="resource-search"
                  type="search"
                  value={searchText}
                  onChange={(event) => updateSearch(event.target.value)}
                  placeholder="Search published study resources…"
                />
                {searchText && <button className="clear-search" type="button" onClick={() => setSearchText('')}>Clear</button>}
                <button className="search-submit" type="submit">Search</button>
              </form>
              <div className="quick-searches" aria-label="Explore MEDNEXORA">
                <span>Explore:</span>
                <button type="button" onClick={() => window.location.assign('/ruhs-bsc-nursing-entrance/syllabus')}>Syllabus lists</button>
                <button type="button" onClick={() => window.location.assign('/study-material')}>Study materials</button>
                <button type="button" onClick={() => window.location.assign('/target-exams')}>Target exams</button>
              </div>
              <a className="hero-text-link" href="/ruhs-bsc-nursing-entrance/syllabus">Explore syllabus references <Icon name="arrow" size={17} /></a>
            </div>

            <div className="hero-visual" aria-label="Illustration of RUHS entrance learning resources">
              <div className="visual-top-label"><span className="status-dot" /> RUHS ENTRANCE RESOURCES</div>
              <div className="visual-main-card">
                <div className="planner-heading">
                  <span className="planner-icon"><Icon name="bookmark" size={20} /></span>
                  <span><small>EXAMINATION FOCUS</small><strong>RUHS B.Sc. Nursing Entrance</strong></span>
                  <Icon name="arrowUpRight" className="planner-arrow" size={18} />
                </div>
                <div className="planner-divider" />
                <p className="planner-label">EXPLORE THE SITE</p>
                <div className="planner-subject">
                  <span className="subject-mark anatomy-mark"><Icon name="book" size={19} /></span>
                  <span><strong>Free chapter lists</strong><small>Two public reference pages</small></span>
                </div>
                <div className="planner-subject">
                  <span className="subject-mark practice-mark"><Icon name="checklist" size={19} /></span>
                  <span><strong>Published resources</strong><small>Availability and review status shown</small></span>
                </div>
                <a className="planner-link" href="/ruhs-bsc-nursing-entrance/syllabus">View syllabus references <Icon name="arrow" size={16} /></a>
              </div>
              <div className="floating-note note-top"><Icon name="spark" size={17} /><span>Content status shown clearly</span></div>
              <div className="floating-note note-bottom"><span className="note-check">✓</span><span>Free public references</span></div>
              <span className="visual-orbit visual-orbit-one" />
              <span className="visual-orbit visual-orbit-two" />
            </div>
          </div>
          <div className="hero-bottom-rule"><span /> <span>RUHS B.SC. NURSING ENTRANCE · STUDY RESOURCES</span> <span /></div>
        </section>

        <section className="section target-exams-section nursing-home-section" id="nursing-semester-1" aria-labelledby="nursing-home-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">ACADEMIC CATALOGUE</p>
                <h2 id="nursing-home-title">Other <span>academic programmes.</span></h2>
              </div>
              <p className="section-intro">Explore separate programmes and their current published-content status.</p>
            </div>
            <div className="nursing-home-launch-card">
              <div>
                <h3>{semesterState === 'loading' ? 'Checking the Semester 1 catalogue' : semesterState === 'error' ? 'Semester 1 catalogue is temporarily unavailable' : semesterState === 'preparing' ? 'Semester 1 content is being prepared' : semesterCatalogue.subjects.length || semesterCatalogue.courses.length ? 'Published Semester 1 content is available' : 'Semester 1 content is being prepared'}</h3>
                <p>{semesterState === 'loading' ? 'Checking for published subjects and courses.' : semesterState === 'error' ? 'The academic catalogue could not be reached. Try again or open the Semester 1 catalogue for its latest status.' : semesterState === 'preparing' ? 'The Semester 1 catalogue is not available right now. Published subjects and learning resources will appear here when available.' : semesterCatalogue.subjects.length || semesterCatalogue.courses.length ? `${semesterCatalogue.subjects.length} published subject${semesterCatalogue.subjects.length === 1 ? '' : 's'} and ${semesterCatalogue.courses.length} published course${semesterCatalogue.courses.length === 1 ? '' : 's'} are currently listed.` : 'Subjects, lessons and learning resources will appear here after publication. Material awaiting review will carry an UNVERIFIED MATERIAL notice.'}</p>
                <p className="nursing-home-launch-note">Student registration and paid purchases remain unavailable in this public experience.</p>
              </div>
              <div className="nursing-home-launch-actions">
                {semesterState === 'error' && <button className="secondary-button" type="button" onClick={() => setSemesterRetryCount((count) => count + 1)}>Try again</button>}
                <a className="course-primary-link" href="/bsc-nursing/semester-1">View Semester 1 catalogue <Icon name="arrowUpRight" size={16} /></a>
              </div>
            </div>
          </div>
        </section>

        <section className="section target-exams-section" id="target-exams" aria-labelledby="target-exams-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">EXISTING EXAM CATALOGUE</p>
                <h2 id="target-exams-title">Browse configured <span>target examinations.</span></h2>
              </div>
                <p className="section-intro">Browse examination records and related materials that have been published in the catalogue.</p>
            </div>
            {catalogState === 'loading' ? <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h3>Loading exam configurations</h3><p>Checking published target examinations.</p></div> : catalogState === 'error' ? <div className="catalog-state-panel" role="alert"><h3>Exam configurations unavailable</h3><p>The catalogue API could not be reached.</p><button className="secondary-button" type="button" onClick={() => setRetryCount((count) => count + 1)}>Try again</button></div> : targetExams.length ? <div className="target-exam-grid">
              {targetExams.map((exam, index) => (
                <a className="target-exam-card" href={`/study-material?examId=${encodeURIComponent(exam.id ?? exam._id)}`} key={exam.id ?? exam._id}>
                  <span className="target-exam-index">0{index + 1}</span>
                  {exam.isPrimary && <span className="target-exam-primary-label">Primary target</span>}
                  <strong>{exam.name}</strong>
                  <span className="target-exam-description">{exam.description}</span>
                  <span className="target-exam-action">View matching resources <Icon name="arrowUpRight" size={16} /></span>
                </a>
              ))}
            </div> : <div className="catalog-state-panel"><h3>No target examinations are published yet</h3><p>Exam records and their details appear here after an administrator publishes them.</p></div>}
            {targetExams.length > 0 && <p className="exam-data-note"><Icon name="shield" size={16} /> Exam-specific details and official-source references are managed in the catalogue. Check the current official notice before relying on them.</p>}
          </div>
        </section>

        <section className="section categories-section" id="categories" aria-labelledby="categories-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PUBLISHED STUDY RESOURCES</p>
                <h2 id="categories-title">Find the right <span>kind of learning resource.</span></h2>
              </div>
              <p className="section-intro">Browse resources by category and review each listing’s examination or programme details.</p>
            </div>
            <div className="category-grid">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} onSelect={selectCategory} />
              ))}
            </div>
          </div>
        </section>

        <section className="section subjects-section" id="subjects" aria-labelledby="subjects-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">SUBJECT-WISE LEARNING</p>
                <h2 id="subjects-title">Explore published subjects and <span>study materials.</span></h2>
              </div>
              <p className="section-intro">Each subject is linked to its configured programme or examination.</p>
            </div>
            <div className="subject-link-grid">
              {subjects.map((subject, index) => (
                <a className="subject-link-card" href={`/study-material?subjectId=${encodeURIComponent(subject.id ?? subject._id)}`} key={subject.id ?? subject._id}>
                  <span className={`subject-link-icon subject-link-icon-${index + 1}`}><Icon name={index === 0 ? 'book' : index === 4 ? 'spark' : 'file'} size={19} /></span>
                  <span><strong>{subject.name}</strong><small>Browse published resources</small></span>
                  <Icon name="arrowUpRight" className="subject-link-arrow" size={16} />
                </a>
              ))}
            </div>
            {catalogState === 'loading' && <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h3>Loading subjects</h3><p>Getting published exam subjects.</p></div>}
            {catalogState === 'ready' && !subjects.length && <div className="catalog-state-panel"><h3>Subjects will appear here</h3><p>Subjects and topics are configured for each published entrance examination.</p></div>}
          </div>
        </section>

        <section className="section featured-section" id="featured" aria-labelledby="featured-title">
          <div className="page-width">
            <div className="section-heading featured-heading">
              <div>
                <p className="eyebrow">PUBLISHED CATALOGUE</p>
                <h2 id="featured-title">Published learning <span>resources.</span></h2>
              </div>
              <button className="text-button" type="button" onClick={showAllMaterials}>View all resources <Icon name="arrow" size={17} /></button>
            </div>

            <div className="catalog-notice"><Icon name="spark" size={16} /><span>Only published resources appear here. Previous-year papers are labeled as verified only when source and legal-availability checks are recorded.</span></div>

            <div className="filter-summary" aria-live="polite">
              <span>{filteredMaterials.length} {filteredMaterials.length === 1 ? 'resource' : 'resources'}</span>
              {(activeCategory !== 'all' || searchText) && (
                <button type="button" onClick={showAllMaterials}>Clear filters <Icon name="close" size={14} /></button>
              )}
            </div>

            {catalogState === 'loading' ? <div className="catalog-state-panel" role="status"><span className="loading-mark" /><h3>Loading published resources</h3><p>Fetching the current study-material catalogue.</p></div> : null}
            {catalogState === 'error' ? <div className="catalog-state-panel" role="alert"><h3>Catalogue unavailable</h3><p>The published catalogue could not be loaded. Please check the API connection and try again.</p><button className="secondary-button" type="button" onClick={() => setRetryCount((count) => count + 1)}>Try again</button></div> : null}
            {catalogState === 'ready' && filteredMaterials.length ? (
              <div className="product-grid">
                {filteredMaterials.slice(0, 6).map((material) => <ProductCard key={material.id} product={material} />)}
              </div>
            ) : catalogState === 'ready' ? (
              <div className="empty-results">
                <span className="empty-icon"><Icon name="search" size={25} /></span>
                <h3>No published resources match</h3>
                <p>{activeCategory === 'previous-year-papers' ? 'No verified previous-year papers are currently published for this catalogue.' : 'Try another search or clear the category filter to browse published resources.'}</p>
                <button className="secondary-button" type="button" onClick={showAllMaterials}>Show all resources</button>
              </div>
            ) : null}
          </div>
        </section>

        <section className="section test-section" id="mock-tests" aria-labelledby="mock-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PRACTICE WITH PURPOSE</p>
                <h2 id="mock-title">Mock tests and <span>practice questions.</span></h2>
              </div>
              <a className="text-button" href="/study-material?resourceType=mock-test">Browse practice <Icon name="arrow" size={17} /></a>
            </div>
            <p className="section-intro mock-section-note">Published practice papers remain part of the existing Exam catalogue. Exam mapping is shown on each resource.</p>
            <div className="product-grid mock-product-grid">
              {mockTests.slice(0, 3).map((item) => <ProductCard key={item.id} product={item} />)}
            </div>
            {catalogState === 'ready' && mockTests.length === 0 && <p className="progress-placeholder-note">Mock tests and practice papers will appear when published for the selected exam.</p>}
          </div>
        </section>

        <section className="section course-section" id="courses" aria-labelledby="course-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">LEARN AT YOUR OWN PACE</p>
                <h2 id="course-title">Published courses and <span>learning bundles.</span></h2>
              </div>
              <div className="section-intro"><p>Explore the courses and bundles that administrators have published.</p><a href="/courses">Browse all courses <Icon name="arrow" size={15} /></a></div>
            </div>
            <div className="product-grid course-product-grid">
              {coursesAndBundles.map((item) => <ProductCard key={item.id} product={item} />)}
            </div>
            {catalogState === 'ready' && coursesAndBundles.length === 0 && <p className="progress-placeholder-note">Courses and bundles will appear here when published.</p>}
          </div>
        </section>

        <section className="section free-practice-section" id="free-practice" aria-labelledby="free-practice-title">
          <div className="page-width free-practice-panel">
            <div className="free-practice-copy">
              <p className="eyebrow">START WITH A FREE RESOURCE</p>
              <h2 id="free-practice-title">Try a little <span>practice first.</span></h2>
              <p>Start with a published free resource, then use the available programme and exam filters to browse related material.</p>
              {freeResources[0] ? <a className="secondary-button" href={`/products/${encodeURIComponent(freeResources[0].id)}`}>View free practice resource <Icon name="arrow" size={16} /></a> : <span className="progress-placeholder-note">No free resources are published yet.</span>}
            </div>
            <span className="free-practice-icon"><Icon name="checklist" size={30} /></span>
          </div>
        </section>

        <section className="section progress-section" id="progress" aria-labelledby="progress-title">
          <div className="page-width">
            <div className="section-heading">
              <div>
                <p className="eyebrow">LEARNING PROGRESS</p>
                <h2 id="progress-title">Build your plan. <span>Track your learning.</span></h2>
              </div>
              <p className="section-intro">Your account reflects practice activity recorded on the platform.</p>
            </div>
            <div className="prep-step-grid">
              <article className="prep-step-card"><span>01</span><Icon name="bookmark" size={20} /><h3>Choose an exam</h3><p>Start with the entrance exam you are preparing for.</p></article>
              <article className="prep-step-card"><span>02</span><Icon name="book" size={20} /><h3>Study by subject</h3><p>Use subject resources after checking the exam-specific mapping.</p></article>
              <article className="prep-step-card"><span>03</span><Icon name="checklist" size={20} /><h3>Review practice</h3><p>Use completed questions and tests to guide your next revision session.</p></article>
            </div>
            <p className="progress-placeholder-note">Complete available practice to build a record of your learning progress.</p>
          </div>
        </section>

        <section className="section benefits-section" id="why-mednexora" aria-labelledby="benefits-title">
          <div className="page-width">
            <div className="center-heading">
              <p className="eyebrow">A CLEAR LEARNING EXPERIENCE</p>
              <h2 id="benefits-title">Learning built around <span>published content.</span></h2>
            </div>
            <div className="benefit-grid">
              <article className="benefit-card"><span className="benefit-icon"><Icon name="bookmark" size={22} /></span><h3>Exam-focused navigation</h3><p>Find published resources through the examination and subject details attached to each listing.</p></article>
              <article className="benefit-card"><span className="benefit-icon"><Icon name="shield" size={22} /></span><h3>Clear resource labels</h3><p>Previous-year papers are distinguished from original practice materials and require verified legal availability.</p></article>
              <article className="benefit-card"><span className="benefit-icon"><Icon name="heart" size={22} /></span><h3>Content status stays clear</h3><p>Materials that have not completed review retain a visible UNVERIFIED MATERIAL notice.</p></article>
            </div>
          </div>
        </section>

        <section className="section stories-section" id="support" aria-labelledby="support-title">
          <div className="page-width story-placeholder">
            <span className="story-icon"><Icon name="heart" size={24} /></span>
            <div>
              <p className="eyebrow">CONTACT &amp; SUPPORT</p>
              <h2 id="support-title">Questions about a resource?</h2>
              <p>Contact MEDNEXORA about account access, published learning materials or the site.</p>
            </div>
            <a className="secondary-button story-contact-link" href="/contact">Contact support <Icon name="arrow" size={15} /></a>
          </div>
        </section>
      </main>

      <SiteFooter />

    </div>
  );
}
