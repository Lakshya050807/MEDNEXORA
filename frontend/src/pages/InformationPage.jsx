import Icon from '../components/Icon.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';

const informationPages = {
  about: {
    eyebrow: 'ABOUT THE PLATFORM',
    title: 'About MEDNEXORA',
    summary: 'MEDNEXORA is an online learning platform for students preparing for the RUHS B.Sc. Nursing entrance examination.',
    notice: 'MEDNEXORA is independent. No affiliation with or endorsement by RUHS or another examination authority is claimed.',
    sections: [
      { title: 'Learning focus', body: 'The planned online courses cover Physics, Chemistry and Biology through chapter notes, MCQ practice and chapter tests. Students will be able to track progress in their accounts. Free chapter-list references are available through the site navigation.' },
      { title: 'Content status', body: 'Material that has not been marked verified is identified as UNVERIFIED MATERIAL. A published item should not be treated as officially endorsed or as a substitute for an institution’s current syllabus.' },
    ],
  },
  contact: {
    eyebrow: 'SUPPORT',
    title: 'Contact MEDNEXORA',
    summary: 'Contact MEDNEXORA about student accounts, learning materials, products, payments, or refund enquiries.',
    sections: [
      { title: 'Website', body: 'Visit the MEDNEXORA website.', link: { href: 'https://mednexora.site', label: 'mednexora.site' } },
      { title: 'Account support', body: 'For registration, sign-in, or account-access help, email the support address below. Do not include your password or authentication codes.' },
      { title: 'Learning material enquiries', body: 'Contact support with questions about published learning materials, catalogue availability, or a content correction. Material availability depends on what has actually been published.' },
      { title: 'Products and payment enquiries', body: 'For product availability, displayed pricing, or a payment question, contact support. Never send payment-card details or security codes.' },
      { title: 'Refund enquiries', body: 'Review the current refund and cancellation information on the policy page. For an existing payment or access issue, contact support; contacting support does not confirm eligibility or that a refund has been initiated.', link: { href: '/refund-cancellation-policy', label: 'Refund and cancellation policy' } },
      { title: 'Email support', body: 'Use the confirmed MEDNEXORA support email. Include only the minimum information needed to understand your enquiry.', link: { href: 'mailto:contact@mednexora.site', label: 'contact@mednexora.site' } },
    ],
  },
  faq: {
    eyebrow: 'HELP AND INFORMATION',
    title: 'Frequently asked questions.',
    summary: 'Practical answers about the current MEDNEXORA site and its learning catalogue.',
    notice: 'Registration availability is controlled by the live service. Paid purchases are currently unavailable; product-specific terms will be shown before any future paid offering.',
    faqs: [
      { question: 'What is MEDNEXORA?', answer: 'MEDNEXORA is an online learning platform for RUHS B.Sc. Nursing entrance preparation. The platform is independent and does not claim examination-authority affiliation or endorsement.' },
      { question: 'Can I create a student account?', answer: 'Registration availability is controlled by the live service. When registration is closed, existing students can still use the login page.' },
      { question: 'How do I know whether learning material is available or reviewed?', answer: 'The catalogue lists material after publication. Items that have not completed the platform’s review process are identified as UNVERIFIED MATERIAL. That label does not indicate endorsement by an institution or examination authority.' },
      { question: 'What is included in the planned courses?', answer: 'The Physics, Chemistry and Biology courses are planned to include chapter notes, MCQ practice, chapter tests and progress tracking. The Complete Combo includes all three courses and full mock tests. Mock tests are not sold separately. Paid purchases are currently unavailable.' },
      { question: 'How will I access paid resources?', answer: 'Paid purchases are currently unavailable. If purchases become available, student access begins after payment is verified and the entitlement is activated. Access stays active while the examination date is unannounced. Once officially announced, access lasts through that date. If the examination authority postpones the exam, MEDNEXORA will extend access to cover the revised date.' },
      { question: 'Are paid products and refunds available?', answer: 'Paid purchases are currently unavailable. Before any paid product is offered, its price, access details, and applicable refund and cancellation terms will be shown. For an existing payment or access question, contact support. Refund requests are manually reviewed within up to 7 working days. If approved, a refund is initiated, with up to 7 further working days for provider or bank processing. Bank-credit timing may vary.' },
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
      { title: 'Service providers and payments', body: 'The website requests fonts from Google Fonts, which receives connection information when your browser loads them. Hosted frontend, backend, database, email, and payment services may process information needed to provide the features in use. Paid purchases are currently unavailable. If Razorpay is used for future purchases, it will process payment information under its privacy notice. Payment-card details are entered with the payment provider, not in the MEDNEXORA account form.' },
      { title: 'Security, retention, and requests', body: 'The application uses password hashing, session controls, and authorization checks. Session records are set to expire based on the configured session lifetime, which can be renewed during use. Account and learning records do not have a general automatic deletion schedule in the application. There is no self-service account deletion feature. To ask about access, correction, or deletion of account information, email support. Requests are reviewed before action.' },
      { title: 'Contact and scope', body: 'For privacy enquiries, email contact@mednexora.site. This is an interim operational notice; it does not state provider-specific logging practices, a retention schedule, or a complete account of applicable legal requirements.' },
    ],
  },
  terms: {
    eyebrow: 'PLATFORM TERMS',
    title: 'Terms and conditions',
    summary: 'These terms describe the current educational service and account use. MEDNEXORA is operated by Ayush Tyagi as an individual.',
    notice: 'Paid purchases are currently unavailable. Product-specific price, access, cancellation, and refund terms must be displayed before any paid product is offered.',
    sections: [
      { title: 'Educational service', body: 'MEDNEXORA provides online learning features for RUHS B.Sc. Nursing entrance preparation. Planned courses include chapter notes, MCQ practice, chapter tests and progress tracking. Full mock tests are included in the Complete Combo only. MEDNEXORA is independent of examination authorities and does not guarantee examination results. Check current official examination information and guidance from your institution.' },
      { title: 'Accounts and responsible use', body: 'Keep your sign-in details private and use only the access granted to your own account. Do not access another person’s account, interfere with the service, or bypass authorization controls. Contact support if you believe your account has been accessed without permission.' },
      { title: 'Learning materials and rights', body: 'Check each item’s publication and verification labels. UNVERIFIED MATERIAL has not completed the platform’s verification process and should be checked against authoritative sources. Do not copy or redistribute material unless you have permission from the relevant rights holder or the item’s stated terms allow it.' },
      { title: 'Availability and purchases', body: 'Features and catalogue availability may change or be unavailable. Paid purchases are currently disabled, and this page does not grant paid access. If paid products are introduced, the product-specific price, access scope, and applicable terms will be shown before checkout.' },
      { title: 'Access validity', body: 'Purchased access stays active while the applicable examination date is unannounced. Once the date is officially announced, access remains valid through that date. If the relevant examination authority postpones the exam, MEDNEXORA will extend access to cover the revised examination date.' },
      { title: 'Questions', body: 'For account, content, or service questions, email contact@mednexora.site. Applicable rights under law are not replaced by this summary.' },
    ],
  },
  refunds: {
    eyebrow: 'CURRENT PAYMENT STATUS',
    title: 'Refund and cancellation policy',
    summary: 'Paid purchases are currently unavailable, so a new product purchase cannot be started through this site.',
    notice: 'Contact support about an existing payment or access issue. Refund eligibility is reviewed individually.',
    sections: [
      { title: 'Current availability', body: 'Paid checkout is unavailable. No new cancellation or refund request can be started from this page.' },
      { title: 'Existing payment questions', body: 'For an existing payment or access issue, email contact@mednexora.site with only the information needed to locate the enquiry. Do not send passwords, one-time codes, or payment-card details. Contacting support does not itself confirm eligibility or that a refund has been initiated.' },
      { title: 'Review and processing', body: 'Refund requests are manually reviewed within up to 7 working days. If approved, the refund is initiated, with up to 7 further working days for provider or bank processing. Bank-credit timing may vary and is not guaranteed.' },
      { title: 'Before paid products are offered', body: 'Before any future paid product is made available, its price, access scope, cancellation process, and applicable refund terms will be shown before checkout.' },
    ],
  },
  products: {
    eyebrow: 'CURRENT PRODUCT INFORMATION',
    title: 'Products and pricing',
    summary: 'Explore the planned online courses for RUHS B.Sc. Nursing entrance preparation and the free chapter-list references available on MEDNEXORA.',
    notice: 'Paid purchases are currently unavailable. Prices have not been finalized and will be announced before checkout becomes available.',
    sections: [
      { title: 'Physics course', body: 'The planned Physics course includes chapter notes, MCQ practice, chapter tests and progress tracking for RUHS B.Sc. Nursing entrance preparation. Availability depends on content review and publication.' },
      { title: 'Chemistry course', body: 'The planned Chemistry course includes chapter notes, MCQ practice, chapter tests and progress tracking for RUHS B.Sc. Nursing entrance preparation. Availability depends on content review and publication.' },
      { title: 'Biology course', body: 'The planned Biology course includes chapter notes, MCQ practice, chapter tests and progress tracking for RUHS B.Sc. Nursing entrance preparation. Availability depends on content review and publication.' },
      { title: 'Complete Combo', body: 'The planned Complete Combo brings together the Physics, Chemistry and Biology courses and full mock tests. Mock tests are included only in the Complete Combo and are not sold separately.' },
      { title: 'Free syllabus references', body: 'The public chapter lists are based on supplied source documents. They are not independently verified as complete official syllabuses.', link: { href: '/ruhs-bsc-nursing-entrance/syllabus', label: 'Browse free chapter lists' } },
      { title: 'Digital access', body: 'The courses are planned for online access through the student account. If purchases become available, access begins after payment is verified and the entitlement is activated. Access stays active while the applicable examination date is unannounced, then remains valid through the officially announced date. MEDNEXORA will extend access if the authority postpones the exam.' },
      { title: 'Availability and pricing', body: 'No paid product or price is currently offered for purchase. Product details, access terms, pricing and applicable policies will be shown before any future checkout.', link: { href: '/contact', label: 'Ask about availability' } },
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
