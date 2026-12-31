import { useEffect, useState } from 'react';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { authApi } from '../services/authApi.js';

export default function StudentPdfReaderPage({ productId }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'loading', url: '', message: '' });

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    setState({ status: 'loading', url: '', message: '' });
    authApi.readPrivateResource(productId, { signal: controller.signal })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ status: 'ready', url: objectUrl, message: '' });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', url: '', message: error?.message || 'The PDF could not be opened.' });
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [productId, attempt]);

  return (
    <>
      <SiteHeader />
      <main className="student-pdf-reader-page">
        <div className="page-width student-pdf-reader-content">
          <nav className="student-pdf-reader-breadcrumb" aria-label="Breadcrumb">
            <a href="/student/dashboard">Student dashboard</a><span aria-hidden="true">/</span><span aria-current="page">Study material</span>
          </nav>
          <div className="student-pdf-reader-heading">
            <div><p className="eyebrow">YOUR LEARNING</p><h1>Read your study material</h1><p>The file is requested through your signed-in account and checked again by the server.</p></div>
            <a className="student-pdf-reader-back" href="/student/dashboard">Back to dashboard</a>
          </div>
          {state.status === 'loading' && <div className="student-pdf-reader-state" role="status">Opening your PDF…</div>}
          {state.status === 'error' && (
            <section className="student-pdf-reader-state student-pdf-reader-error" role="alert">
              <h2>This PDF is unavailable</h2><p>{state.message}</p>
              <button className="secondary-button" type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
            </section>
          )}
          {state.status === 'ready' && (
            <div className="student-pdf-reader-frame-wrap">
              <iframe className="student-pdf-reader-frame" title="Study material PDF" src={`${state.url}#toolbar=0&navpanes=0`} />
              <p className="student-pdf-reader-note">This reader hides common PDF controls where the browser supports it. Content shown in a browser cannot be made impossible to copy or capture.</p>
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
