const metadata = {
  '/': ['MEDNEXORA — RUHS B.Sc. Nursing Entrance Learning', 'Explore free chapter-list references and planned online courses for RUHS B.Sc. Nursing entrance preparation.'],
  '/about': ['About MEDNEXORA — RUHS B.Sc. Nursing Entrance Learning', 'Learn about MEDNEXORA, an individual-operated platform with a current public focus on RUHS B.Sc. Nursing entrance learning.'],
  '/contact': ['Contact MEDNEXORA', 'Contact MEDNEXORA support about registration, account access, payments, or refund enquiries.'],
  '/products-and-pricing': ['Products and Pricing — MEDNEXORA', 'Explore planned Physics, Chemistry, Biology and Complete Combo online courses. Paid purchases are currently unavailable.'],
  '/faq': ['Frequently Asked Questions — MEDNEXORA', 'Answers about the current MEDNEXORA site, account access, learning catalogue, and unavailable paid purchases.'],
  '/privacy-policy': ['Interim Privacy Notice — MEDNEXORA', 'Interim information about account, session, learning, and service-provider data handled by MEDNEXORA.'],
  '/terms-and-conditions': ['Terms and Conditions — MEDNEXORA', 'Current service, account-use, content-status, and availability terms for MEDNEXORA. Paid purchases are unavailable.'],
  '/refund-cancellation-policy': ['Refund and Cancellation Policy — MEDNEXORA', 'Paid purchases are unavailable. Contact support about an existing payment or access issue.'],
  '/login': ['Student Login — MEDNEXORA', 'Sign in to your MEDNEXORA student account.'],
  '/register': ['Student Registration — MEDNEXORA', 'Student registration availability is controlled by the live MEDNEXORA service. Existing students can sign in.'],
  '/forgot-password': ['Password Recovery — MEDNEXORA', 'Request instructions to reset your MEDNEXORA account password.'],
  '/reset-password': ['Reset Password — MEDNEXORA', 'Choose a new password for your MEDNEXORA account.'],
  '/admin/login': ['Admin Login — MEDNEXORA', 'Administrator access for the MEDNEXORA content workspace.'],
  '/admin': ['Admin Workspace — MEDNEXORA', 'Manage MEDNEXORA educational content and platform records.'],
  '/student/dashboard': ['Student Dashboard — MEDNEXORA', 'View your MEDNEXORA resources, courses and recorded practice activity.'],
  '/student/library': ['Study Material Reader — MEDNEXORA', 'Read study materials available to your MEDNEXORA student account.'],
  '/my-courses': ['My Courses — MEDNEXORA', 'Continue courses available to your MEDNEXORA student account.'],
  '/study-material': ['Study Materials — MEDNEXORA', 'Browse published MEDNEXORA study resources and review each item’s publication and content-status labels.'],
  '/target-exams': ['Target Examinations — MEDNEXORA', 'Browse published examination records and any available subject outlines.'],
  '/ruhs-bsc-nursing-entrance': ['RUHS B.Sc. Nursing Entrance Syllabus References — MEDNEXORA', 'Explore free Class 11 Biology and Class 12 PCB chapter-list references for RUHS B.Sc. Nursing entrance preparation.'],
  '/ruhs-bsc-nursing-entrance/syllabus': ['RUHS B.Sc. Nursing Entrance Syllabus References — MEDNEXORA', 'Explore free Class 11 Biology and Class 12 PCB chapter-list references for RUHS B.Sc. Nursing entrance preparation.'],
  '/ruhs-bsc-nursing-entrance/syllabus/biology': ['Biology – Class 11 Chapter List — MEDNEXORA', 'Explore 19 Class 11 Biology chapter titles in a free educational reference for RUHS B.Sc. Nursing entrance preparation.'],
  '/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb': ['Class 12 PCB Chapter List — MEDNEXORA', 'Explore free Class 12 Biology, Physics and Chemistry chapter lists from the supplied reference PDF.'],
  '/courses': ['Courses — MEDNEXORA', 'Browse published courses and their configured academic or examination associations.'],
  '/bsc-nursing/semester-1': ['B.Sc. Nursing 1st Semester — MEDNEXORA', 'See the B.Sc. Nursing 1st Semester catalogue. Subjects and learning resources appear after approved content is published.'],
  '/practice': ['Practice and Mock Tests — MEDNEXORA', 'Use published MCQ practice and mock tests available to your student account.'],
  '/cart': ['Your Cart — MEDNEXORA', 'Review study resources selected for checkout.'],
  '/orders': ['Order History — MEDNEXORA', 'Review purchase orders and payment status for your student account.'],
};

export function pageMetadataFor(pathname = '/') {
  const path = pathname.replace(/\/+$/u, '') || '/';
  if (metadata[path]) return { title: metadata[path][0], description: metadata[path][1], robots: isPrivatePath(path) || isInterimPolicyPage(path) ? 'noindex, nofollow, noarchive' : 'index, follow' };
  if (/^\/student\/library\/[^/]+\/read$/u.test(path)) return { title: metadata['/student/library'][0], description: metadata['/student/library'][1], robots: 'noindex, nofollow, noarchive' };
  if (path.startsWith('/products/')) return { title: 'Study Material Details — MEDNEXORA', description: 'View the details and configured preview for a published MEDNEXORA study resource.', robots: 'index, follow' };
  if (path.startsWith('/courses/')) return { title: 'Course Details — MEDNEXORA', description: 'View available MEDNEXORA course information and access details.', robots: isPrivatePath(path) ? 'noindex, nofollow, noarchive' : 'index, follow' };
  if (path.startsWith('/practice/')) return { title: 'Practice Results — MEDNEXORA', description: 'View the practice attempt information available to your student account.', robots: 'noindex, nofollow, noarchive' };
  return { title: 'Page Not Found — MEDNEXORA', description: 'The requested MEDNEXORA page could not be found.', robots: 'noindex, nofollow, noarchive' };
}

function isPrivatePath(path) {
  return /^\/(?:admin|student|my-courses|orders|cart|practice)(?:\/|$)/u.test(path)
    || /^\/courses\/[^/]+\/learn$/u.test(path)
    || path === '/login' || path === '/register' || path === '/forgot-password' || path === '/reset-password';
}

function isInterimPolicyPage(path) {
  return ['/faq', '/privacy-policy', '/terms-and-conditions', '/refund-cancellation-policy'].includes(path);
}

function setMeta(documentRef, selector, attribute, key, value) {
  let element = documentRef.head.querySelector(selector);
  if (!element) {
    element = documentRef.createElement('meta');
    element.setAttribute(attribute, key);
    documentRef.head.appendChild(element);
  }
  element.setAttribute('content', value);
}

export function applyPageMetadata(documentRef, locationRef, pathname) {
  const page = pageMetadataFor(pathname);
  documentRef.title = page.title;
  setMeta(documentRef, 'meta[name="description"]', 'name', 'description', page.description);
  setMeta(documentRef, 'meta[name="robots"]', 'name', 'robots', page.robots);
  setMeta(documentRef, 'meta[property="og:site_name"]', 'property', 'og:site_name', 'MEDNEXORA');
  setMeta(documentRef, 'meta[property="og:type"]', 'property', 'og:type', 'website');
  setMeta(documentRef, 'meta[property="og:title"]', 'property', 'og:title', page.title);
  setMeta(documentRef, 'meta[property="og:description"]', 'property', 'og:description', page.description);
  setMeta(documentRef, 'meta[property="og:url"]', 'property', 'og:url', `${locationRef.origin}${pathname}`);
  setMeta(documentRef, 'meta[property="og:image"]', 'property', 'og:image', `${locationRef.origin}/mednexora-logo.png`);
  setMeta(documentRef, 'meta[property="og:image:alt"]', 'property', 'og:image:alt', 'MEDNEXORA emerald and gold logo');
  setMeta(documentRef, 'meta[name="twitter:card"]', 'name', 'twitter:card', 'summary');
  let canonical = documentRef.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = documentRef.createElement('link');
    canonical.rel = 'canonical';
    documentRef.head.appendChild(canonical);
  }
  canonical.href = `${locationRef.origin}${pathname}`;
}
