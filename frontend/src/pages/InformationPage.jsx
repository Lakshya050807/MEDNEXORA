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
    eyebrow: 'OWNER CONFIRMATION REQUIRED',
    title: 'Frequently asked questions.',
    summary: 'Practical answers about the current MEDNEXORA site and its learning catalogue.',
    notice: 'Commercial and legal terms are still being finalized. This page does not replace a final policy or the information shown before an action.',
    faqs: [
      { question: 'What is MEDNEXORA?', answer: 'MEDNEXORA is an educational learning platform operated by Ayush Tyagi as an individual. Its initial learning focus is B.Sc. Nursing. No accreditation, institutional affiliation, or official examination-board status is claimed.' },
      { question: 'What information is needed to create a student account?', answer: 'When registration is open, the form asks for a name, email address, and password. The application stores a password hash rather than the submitted password. Password recovery is not available during the initial launch.' },
      { question: 'How do I know whether learning material is available or verified?', answer: 'The live catalogue shows material after it has been published. Items that have not been content-verified are identified as UNVERIFIED MATERIAL. A label does not mean an institution or examination authority has endorsed the material.' },
      { question: 'Are paid products and refunds available?', answer: 'Product availability and price must be shown by the live catalogue. Final refund and cancellation terms are still being prepared; do not assume a refund period or eligibility rule from this FAQ. Contact support before purchasing if the applicable terms are not clear.' },
      { question: 'How can I contact support?', answer: 'Email contact@mednexora.site for account, access, product, payment, privacy, or refund enquiries. Do not send your password, one-time codes, or payment-card details.' },
    ],
  },
  privacy: {
    eyebrow: 'POLICY DRAFT',
    title: 'Privacy policy',
    summary: 'A factual interim summary of information handled by the application. The operator must review and complete this notice before treating it as the final privacy policy.',
    notice: 'Interim information — not a final legal policy. Provider-level logging, retention periods, and applicable legal wording have not been confirmed here.',
    sections: [
      { title: 'Account and learning information', body: 'When an account is created, the application stores the name and email provided and a password hash; it does not need to store the submitted password in readable form. If you use learning features, the application can store course progress and practice-attempt records associated with your account.' },
      { title: 'Sessions, orders, and uploaded resources', body: 'The application uses an HttpOnly authentication session cookie, marked Secure in production and configured with SameSite=Lax. If an order or payment feature is enabled and used, order and payment-status records are handled by the application. Private learning files are stored separately from the public frontend and are served through protected application routes.' },
      { title: 'Service providers and payments', body: 'The site uses hosted frontend, backend, and database services to operate. Razorpay is used for payment processing only when a payment feature is enabled. Payment-card credentials are handled by the payment provider rather than collected in MEDNEXORA account forms. The providers’ own notices describe their processing.' },
      { title: 'Security, retention, and requests', body: 'The application uses password hashing, session controls, and access checks. No specific data-retention period is stated in this interim notice. To ask about access, correction, or deletion of account information, contact support; each request may need review before action.' },
      { title: 'Contact and review status', body: 'For privacy enquiries, email contact@mednexora.site. This interim summary has no effective date and requires operator and appropriate legal review before it is treated as the final policy.' },
    ],
  },
  terms: {
    eyebrow: 'POLICY DRAFT',
    title: 'Terms and conditions',
    summary: 'MEDNEXORA is an individual-operated educational learning platform. These draft terms are not final and should not be treated as an approved contract.',
    notice: 'Draft for operator and legal review. Sales, access duration, cancellation, and dispute terms must be approved before paid purchases are offered.',
    sections: [
      { title: 'Operator and learning service', body: 'MEDNEXORA is operated by Ayush Tyagi as an individual. It provides educational learning resources, beginning with a B.Sc. Nursing focus. It does not claim to be a university, college, nursing council, or officially affiliated examination body, and it does not guarantee examination outcomes.' },
      { title: 'Accounts and responsible use', body: 'Use accurate account details and keep your password private. Do not attempt to access another person’s account or bypass access controls. The operator is preparing detailed account, content-use, and suspension terms; this draft does not set out a complete contractual policy.' },
      { title: 'Content, availability, and purchases', body: 'Catalogue entries and their displayed status determine what the site currently presents. Material labelled UNVERIFIED MATERIAL has not completed the platform’s content-verification process. Product availability, price, access duration, and purchase terms must be stated before a product is offered; no paid access should be assumed from a listing alone.' },
      { title: 'Changes, contact, and review status', body: 'The service and catalogue may change as learning material is prepared. Final rules for intellectual property, paid access, cancellation, disputes, and service changes require operator approval and appropriate review. Contact contact@mednexora.site with questions. This draft has no effective date.' },
    ],
  },
  refunds: {
    eyebrow: 'POLICY DRAFT',
    title: 'Refund and cancellation policy',
    summary: 'The refund and cancellation terms are awaiting owner confirmation.',
    notice: 'Refund and cancellation terms have not been finalized. No eligibility rule, request deadline, processing time, or refund promise is stated here. Paid purchases must not be offered until approved terms are available.',
    sections: [
      { title: 'Before placing an order', body: 'Review the product description, price, and applicable terms shown by the service before proceeding. If those terms are not available or do not explain cancellation and refunds, do not place an order and contact support first.' },
      { title: 'Refund and cancellation enquiries', body: 'For an existing payment or access issue, email contact@mednexora.site with the minimum information needed to locate the enquiry. Do not include passwords, one-time codes, or payment-card details. Contacting support does not itself confirm refund eligibility or that a refund has been initiated.' },
      { title: 'Policy status', body: 'The operator must approve the eligibility rules, exceptions, request process, and any processing estimates before this page can serve as a final refund policy. No subscription or renewal terms are stated here.' },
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
