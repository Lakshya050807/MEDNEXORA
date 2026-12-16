import Icon from '../components/Icon.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';

const informationPages = {
  about: {
    eyebrow: 'ABOUT THE PLATFORM',
    title: 'About MEDNEXORA',
    summary: 'MEDNEXORA is an online educational learning platform operated by Ayush Tyagi as an individual, with an initial focus on B.Sc. Nursing Semester 1.',
    notice: 'No accreditation, institutional affiliation, or official examination-board status is claimed here.',
    sections: [
      { title: 'Learning focus', body: 'The platform is being prepared to support B.Sc. Nursing learners, beginning with a Semester 1 catalogue. Subjects and resources appear only after they have been added to the platform and published.' },
      { title: 'Content status', body: 'Material that has not been marked verified is identified as UNVERIFIED MATERIAL. A published item should not be treated as officially endorsed or as a substitute for an institution’s current syllabus.' },
    ],
  },
  contact: {
    eyebrow: 'SUPPORT',
    title: 'Contact MEDNEXORA',
    summary: 'Contact us about registration, account access, payments, or refund enquiries.',
    sections: [
      { title: 'Email support', body: 'For help, use the confirmed MEDNEXORA support email. Please do not include passwords, one-time codes, or payment card details in your message.', link: { href: 'mailto:contact@mednexora.site', label: 'contact@mednexora.site' } },
      { title: 'What to include', body: 'For an account, order, access, or refund question, describe the issue and include only the minimum information needed to identify it. Never send your password or authentication codes.' },
    ],
  },
  faq: {
    eyebrow: 'OWNER CONFIRMATION REQUIRED',
    title: 'Frequently asked questions.',
    summary: 'Answers are awaiting owner confirmation so this page accurately reflects the service, its policies, and current operation.',
    notice: 'The checklist contains topics to answer, but no approved answers. Do not treat the prompts below as service terms.',
    faqs: [
      { question: 'What do I need to register, and what student information is collected?', answer: 'Owner confirmation required: provide the actual registration requirements and information collected, including whether learning, technical, device, cookie, or analytics data is collected.' },
      { question: 'How do purchases, previews, downloads, and access work?', answer: 'Owner confirmation required: describe the available digital products, configured previews, access duration and restrictions, order status meanings, and supported devices or technical requirements.' },
      { question: 'What are the refund and cancellation rules?', answer: 'Owner confirmation required: approve eligibility, exclusions, request steps, cancellation rules, and accurate review and payment-processing timelines. See the Refund and Cancellation page after it is approved.' },
      { question: 'How can I contact support or request account help?', answer: 'Owner confirmation required: provide the monitored support channel and the process for account, privacy, order, access, and refund enquiries.' },
      { question: 'How is examination information maintained?', answer: 'Owner confirmation required: describe the sources, update process, correction route, and any verified affiliation or limitation. Do not imply official endorsement without evidence.' },
    ],
  },
  privacy: {
    eyebrow: 'POLICY DRAFT',
    title: 'Privacy policy',
    summary: 'This page needs owner review and accurate service details before public launch.',
    notice: 'Draft placeholder — confirm the actual data practices and have this policy reviewed before publishing.',
    sections: [
      { title: 'Information collected', body: '[Describe the account, learning, order, device and analytics data the live service actually collects.]' },
      { title: 'How information is used and shared', body: '[Describe service purposes, processors, payment-provider data handling and any other sharing that applies.]' },
      { title: 'Retention and user requests', body: '[Describe retention periods and the process for access, correction or deletion requests.]' },
      { title: 'Contact and effective date', body: '[Add the confirmed privacy contact and effective date.]' },
    ],
  },
  terms: {
    eyebrow: 'POLICY DRAFT',
    title: 'Terms and conditions',
    summary: 'This page needs approved terms that match the final MEDNEXORA service and sales process.',
    notice: 'Draft placeholder — add the owner-approved terms and obtain appropriate review before public launch.',
    sections: [
      { title: 'Service and accounts', body: '[Describe the service, account requirements and account responsibilities.]' },
      { title: 'Digital resources and access', body: '[Describe accurate purchase, free-resource, preview, download and access terms.]' },
      { title: 'Acceptable use and service changes', body: '[Add the approved usage rules, content permissions and service-change terms.]' },
      { title: 'Contact and effective date', body: '[Add the confirmed business contact and effective date.]' },
    ],
  },
  refunds: {
    eyebrow: 'POLICY DRAFT',
    title: 'Refund and cancellation policy',
    summary: 'The refund and cancellation terms are awaiting owner confirmation.',
    notice: 'Draft placeholder — no refund period, eligibility rule or promise is stated here. Add the approved policy and review it before accepting public purchases.',
    sections: [
      { title: 'Refund eligibility', body: '[Insert the owner-approved refund eligibility rules and any applicable exceptions.]' },
      { title: 'Cancellation process', body: '[Explain how a student can request cancellation and what information is needed.]' },
      { title: 'Processing and support', body: '[Describe the confirmed handling process, expected communication and support contact. Do not add an unverified timeframe.]' },
    ],
  },
  products: {
    eyebrow: 'CATALOGUE IN PREPARATION',
    title: 'Products and pricing',
    summary: 'MEDNEXORA is preparing its initial B.Sc. Nursing learning catalogue.',
    notice: 'No confirmed product or price is being offered for purchase on this page. Do not assume a resource is available for purchase unless the live catalogue explicitly shows it.',
    sections: [
      { title: 'Semester 1 catalogue', body: 'Approved subjects and learning resources will appear after the content team adds and publishes them. No syllabus, question set, or price is invented to fill an empty catalogue.' },
      { title: 'Availability and pricing', body: 'Product descriptions and prices will be shown with an item only after they are confirmed. Purchasing remains subject to the availability shown by the live service.' },
    ],
  },
};

export default function InformationPage({ page = 'about' }) {
  const content = informationPages[page] ?? informationPages.about;
  const needsOwnerConfirmation = ['faq', 'privacy', 'terms', 'refunds'].includes(page);
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="information-page">
        <div className="page-width">
          <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
            <a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">{content.title}</span>
          </nav>
          <header className="information-hero">
            <p className="eyebrow">{content.eyebrow}</p>
            <h1>{content.title}</h1>
            <p>{content.summary}</p>
          </header>
          {content.notice && <aside className={`information-notice${needsOwnerConfirmation ? ' is-draft' : ''}`} role="note"><Icon name={needsOwnerConfirmation ? 'file' : 'shield'} size={19} /><p>{content.notice}</p></aside>}
          {content.faqs ? (
            <section className="information-faq-list" aria-label="Frequently asked questions">
              {content.faqs.map((item) => <details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}
            </section>
          ) : (
            <div className="information-section-list">
              {content.sections.map((section) => <section className="information-section" key={section.title}><h2>{section.title}</h2><p>{section.body}</p>{section.link && <a href={section.link.href}>{section.link.label}</a>}</section>)}
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
