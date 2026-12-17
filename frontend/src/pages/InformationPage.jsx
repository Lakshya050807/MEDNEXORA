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
    summary: 'Contact MEDNEXORA about student accounts, learning materials, products, payments, or refund enquiries.',
    sections: [
      { title: 'Operator', body: 'MEDNEXORA is operated by Ayush Tyagi as an individual. It is not a registered company or LLP.' },
      { title: 'Website', body: 'Visit the MEDNEXORA website.', link: { href: 'https://mednexora.site', label: 'mednexora.site' } },
      { title: 'Account support', body: 'For registration, sign-in, or account-access help, email the support address below. Do not include your password or authentication codes.' },
      { title: 'Learning material enquiries', body: 'Contact support with questions about published learning materials, catalogue availability, or a content correction. Material availability depends on what has actually been published.' },
      { title: 'Products and payment enquiries', body: 'For product availability, displayed pricing, or a payment question, contact support. Never send payment-card details or security codes.' },
      { title: 'Refund enquiries', body: 'Contact support about a refund or cancellation enquiry. The refund and cancellation terms are still being prepared; contacting support does not confirm eligibility or that a refund has been initiated.' },
      { title: 'Email support', body: 'Use the confirmed MEDNEXORA support email. Include only the minimum information needed to understand your enquiry.', link: { href: 'mailto:contact@mednexora.site', label: 'contact@mednexora.site' } },
    ],
  },
  faq: {
    eyebrow: 'ANSWERS ABOUT THE CURRENT SITE',
    title: 'Frequently asked questions.',
    summary: 'Practical answers about the current MEDNEXORA site and its learning catalogue.',
    notice: 'Registration availability is controlled by the live service. Paid purchases are currently unavailable; product-specific terms will be shown before any future paid offering.',
    faqs: [
      { question: 'What is MEDNEXORA?', answer: 'MEDNEXORA is an educational learning platform operated by Ayush Tyagi as an individual. Its initial learning focus is B.Sc. Nursing. No accreditation, institutional affiliation, or official examination-board status is claimed.' },
      { question: 'What information is needed to create a student account?', answer: 'When registration is open, the form asks for a name, email address, and password. The application stores a password hash rather than the submitted password. Password recovery is not available during the initial launch.' },
      { question: 'How do I know whether learning material is available or verified?', answer: 'The live catalogue shows material after it has been published. Items that have not been content-verified are identified as UNVERIFIED MATERIAL. A label does not mean an institution or examination authority has endorsed the material.' },
      { question: 'Are paid products and refunds available?', answer: 'Paid purchases are currently unavailable. Before any paid product is offered, its price, access details, and applicable refund and cancellation terms will be shown. For an existing payment or access question, contact support; this FAQ does not determine refund eligibility.' },
      { question: 'How can I contact support?', answer: 'Email contact@mednexora.site for account, access, product, payment, privacy, or refund enquiries. Do not send your password, one-time codes, or payment-card details.' },
    ],
  },
  privacy: {
    eyebrow: 'INTERIM PRIVACY NOTICE',
    title: 'Privacy policy',
    summary: 'This interim notice describes the main account and learning information handled by the application. It does not state a complete retention schedule or replace a full privacy notice.',
    notice: 'Operational information only. Hosting and service providers may process technical data under their own terms; provider-specific log contents and retention periods are not stated here.',
    sections: [
      { title: 'Account and learning information', body: 'An account stores the name and email address supplied at registration and a password hash rather than the submitted password in readable form. Depending on the features used, the application can also store course progress and practice or test-attempt records associated with the account.' },
      { title: 'Sessions, orders, and uploaded resources', body: 'Sign-in uses a server-side session and a browser cookie configured as HttpOnly, Secure on production HTTPS, and SameSite=Lax. If order or payment features are enabled and used, the application handles order and payment-status records. Private learning files are stored outside the public frontend and delivered through protected application routes.' },
      { title: 'Service providers and payments', body: 'Hosted frontend, backend, database, email, and payment services may process information needed to provide the features in use. Paid purchases are currently unavailable. If a payment feature is enabled in the future, its provider will be identified before purchase; payment-card details are entered with the payment provider, not in the MEDNEXORA account form.' },
      { title: 'Security, retention, and requests', body: 'The application uses password hashing, session controls, and authorization checks. No specific data-retention period is stated here. To ask about access, correction, or deletion of account information, email support; requests are reviewed before action.' },
      { title: 'Contact and scope', body: 'For privacy enquiries, email contact@mednexora.site. This is an interim operational notice; it does not state provider-specific logging practices, a retention schedule, or a complete account of applicable legal requirements.' },
    ],
  },
  terms: {
    eyebrow: 'PLATFORM TERMS',
    title: 'Terms and conditions',
    summary: 'These terms describe the current educational service and account use. MEDNEXORA is operated by Ayush Tyagi as an individual.',
    notice: 'Paid purchases are currently unavailable. Product-specific price, access, cancellation, and refund terms must be displayed before any paid product is offered.',
    sections: [
      { title: 'Educational service', body: 'MEDNEXORA provides online learning features with an initial focus on B.Sc. Nursing Semester 1. It is not presented as a university, college, nursing council, government body, or affiliated examination authority and does not guarantee examination results. Follow your institution’s current syllabus and official guidance.' },
      { title: 'Accounts and responsible use', body: 'Keep your sign-in details private and use only the access granted to your own account. Do not access another person’s account, interfere with the service, or bypass authorization controls. Contact support if you believe your account has been accessed without permission.' },
      { title: 'Learning materials and rights', body: 'Check each item’s publication and verification labels. UNVERIFIED MATERIAL has not completed the platform’s verification process and should be checked against authoritative sources. Do not copy or redistribute material unless you have permission from the relevant rights holder or the item’s stated terms allow it.' },
      { title: 'Availability and purchases', body: 'Features and catalogue availability may change or be unavailable. Paid purchases are currently disabled, and this page does not grant paid access. If paid products are introduced, the product-specific price, access scope, and applicable terms will be shown before checkout.' },
      { title: 'Questions', body: 'For account, content, or service questions, email contact@mednexora.site. Applicable rights under law are not replaced by this summary.' },
    ],
  },
  refunds: {
    eyebrow: 'CURRENT PAYMENT STATUS',
    title: 'Refund and cancellation policy',
    summary: 'Paid purchases are currently unavailable, so a new product purchase cannot be started through this site.',
    notice: 'This interim notice does not promise refund eligibility, a request deadline, or a processing time. Contact support about an existing payment or access issue.',
    sections: [
      { title: 'Current availability', body: 'Paid checkout is unavailable. No new cancellation or refund request can be started from this page.' },
      { title: 'Existing payment questions', body: 'For an existing payment or access issue, email contact@mednexora.site with only the information needed to locate the enquiry. Do not send passwords, one-time codes, or payment-card details. Contacting support does not itself confirm eligibility or that a refund has been initiated.' },
      { title: 'Before paid products are offered', body: 'Before any future paid product is made available, its price, access scope, cancellation process, and applicable refund terms will be shown before checkout. No refund period, fee, eligibility window, or processing estimate is stated here.' },
    ],
  },
  products: {
    eyebrow: 'CATALOGUE IN PREPARATION',
    title: 'Products and pricing',
    summary: 'MEDNEXORA is preparing its initial B.Sc. Nursing learning catalogue.',
    notice: 'Paid purchases are currently unavailable. This page does not offer a confirmed product or price for purchase.',
    sections: [
      { title: 'Semester 1 catalogue', body: 'Approved subjects and learning resources will appear after the content team adds and publishes them. No syllabus, question set, or price is invented to fill an empty catalogue.' },
      { title: 'Availability and pricing', body: 'Product descriptions and prices will appear only after they are confirmed. A published learning item is not a promise that a paid product or checkout is available.' },
    ],
  },
};

export default function InformationPage({ page = 'about' }) {
  const content = informationPages[page] ?? informationPages.about;
  const hasInterimNotice = ['faq', 'privacy', 'terms', 'refunds'].includes(page);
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
          {content.notice && <aside className={`information-notice${hasInterimNotice ? ' is-interim' : ''}`} role="note"><Icon name={hasInterimNotice ? 'file' : 'shield'} size={19} /><p>{content.notice}</p></aside>}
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
