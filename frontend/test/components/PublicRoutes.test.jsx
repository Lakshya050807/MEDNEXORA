import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { launchApi } from '../../src/services/launchApi.js';
import AppRoutes from '../../src/routes/AppRoutes.jsx';

vi.mock('../../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: null, register: vi.fn(), login: vi.fn() }),
}));
vi.mock('../../src/services/launchApi.js', () => ({
  launchApi: { getStatus: vi.fn().mockResolvedValue({ registrationEnabled: false, paidPurchasesEnabled: false }) },
}));

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));

describe('public information and fallback routes', () => {
  function expectNoPolicyTemplatePrompts() {
    const text = document.querySelector('main').textContent.toLowerCase();
    for (const prompt of [
      'insert the owner-approved',
      'add the approved',
      'owner confirmation required:',
      'policy draft',
      'awaiting owner confirmation',
    ]) {
      expect(text).not.toContain(prompt);
    }
    expect(text).not.toMatch(/\[[a-z][^\]]*\]/u);
  }

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('shows a clear refund-policy status without raw drafting prompts or invented terms', async () => {
    window.history.replaceState({}, '', '/refund-cancellation-policy');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Refund and cancellation policy' })).toBeTruthy();
    expect(screen.getByText(/Paid purchases are currently unavailable/u)).toBeTruthy();
    expect(screen.getByText(/Contacting support does not itself confirm eligibility/u)).toBeTruthy();
    expect(screen.getByText(/Refund requests are manually reviewed within up to 7 working days/u)).toBeTruthy();
    expect(screen.getByText(/up to 7 further working days for provider or bank processing/u)).toBeTruthy();
    expect(screen.getByText(/Bank-credit timing may vary and is not guaranteed/u)).toBeTruthy();
    expectNoPolicyTemplatePrompts();
    expect(document.querySelector('.site-footer').textContent).not.toMatch(/awaiting owner confirmation/iu);
  });

  it('omits password-storage implementation notes without leaving empty UI', async () => {
    launchApi.getStatus.mockResolvedValueOnce({ registrationEnabled: true, paidPurchasesEnabled: false });
    window.history.replaceState({}, '', '/register');
    render(<AppRoutes />);
    expect(await screen.findByRole('button', { name: /Create account/u })).toBeTruthy();
    expect(document.querySelector('.auth-privacy-note')).toBeNull();
    expect(document.querySelector('main').textContent).not.toMatch(/Your password is not stored in readable form|Submitted passwords are not stored in readable form/iu);
    cleanup();

    window.history.replaceState({}, '', '/privacy-policy');
    render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Privacy policy' })).toBeTruthy();
    expect(document.querySelector('main').textContent).not.toMatch(/Submitted passwords are not stored in readable form/iu);
    expect(document.querySelector('main').textContent).toMatch(/We store the name and email address supplied during registration/u);
    expect(document.querySelector('main').textContent).toMatch(/course progress and practice or test-attempt records/u);
  });

  it('keeps About factual and preserves Contact support sections without the operator disclosure', async () => {
    window.history.replaceState({}, '', '/about');
    const { unmount } = render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'About MEDNEXORA' })).toBeTruthy();
    expect(screen.getByText(/online learning platform for students preparing for the RUHS B.Sc. Nursing entrance examination/u)).toBeTruthy();
    expect(document.querySelector('main').textContent).not.toMatch(/Ayush Tyagi/u);
    expect(screen.getByText(/MEDNEXORA is an independent learning platform and is not affiliated with or endorsed by RUHS/u)).toBeTruthy();
    unmount();

    window.history.replaceState({}, '', '/contact');
    const contact = render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Contact MEDNEXORA' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'contact@mednexora.site' }).getAttribute('href')).toBe('mailto:contact@mednexora.site');
    expect(screen.getByRole('link', { name: 'mednexora.site' }).getAttribute('href')).toBe('https://mednexora.site');
    expect(screen.queryByRole('heading', { name: 'Operator' })).toBeNull();
    expect(screen.queryByText(/registered company or LLP/u)).toBeNull();
    expect(screen.getByText(/registration, sign-in, or account-access help/u)).toBeTruthy();
    expect(screen.getByText(/published learning materials, catalogue availability, or a content correction/u)).toBeTruthy();
    expect(screen.getByText(/product availability, displayed pricing, or a payment question/u)).toBeTruthy();
    expect(screen.getByText(/current refund and cancellation information on the policy page/u)).toBeTruthy();
    expect(screen.getByText(/do not include your password or authentication codes/iu)).toBeTruthy();
    expect(screen.getByText(/never send payment-card details or security codes/iu)).toBeTruthy();
    contact.unmount();

    window.history.replaceState({}, '', '/products-and-pricing');
    render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Products and pricing' })).toBeTruthy();
    expect(screen.getByText(/Paid checkout is currently closed. No product prices have been approved/u)).toBeTruthy();
    for (const subject of ['Physics', 'Chemistry', 'Biology']) {
      expect(screen.getByRole('heading', { name: `${subject} course` })).toBeTruthy();
    }
    expect(screen.getByRole('heading', { name: 'Complete Combo' })).toBeTruthy();
    expect(screen.getByText(/Mock tests are included only in Complete Combo and are not sold separately/u)).toBeTruthy();
    expect(screen.getByText(/Access stays active while the applicable examination date is unannounced/u)).toBeTruthy();
    expect(screen.getByText(/extends to a revised date if the examination authority postpones the exam/u)).toBeTruthy();
    expect(screen.getByText(/online access through a student account/u)).toBeTruthy();
    expect(screen.getAllByText(/chapter notes, MCQ practice, chapter tests and progress tracking/u)).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Browse free chapter lists' }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus');
    expect(document.querySelector('main a[href*="checkout"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Products and pricing' }).getAttribute('href')).toBe('/products-and-pricing');
    expect(document.querySelector('main').textContent).not.toMatch(/planned|in preparation|not final/iu);
  });

  it('keeps FAQ and legal policy pages factual, clearly interim where needed, and free of template prompts', async () => {
    window.history.replaceState({}, '', '/faq');
    render(<AppRoutes />);
    expect(screen.getByText(/Registration status is shown by the live service/i)).toBeTruthy();
    expect(screen.getByText(/When registration is closed, existing students can still use the login page/i)).toBeTruthy();
    expect(screen.getByText(/If the examination authority postpones the exam, MEDNEXORA will extend access/u)).toBeTruthy();
    expect(screen.getByText(/Refund requests are manually reviewed within up to 7 working days/u)).toBeTruthy();
    expect(document.querySelector('main').textContent).not.toMatch(/Ayush Tyagi/u);
    expectNoPolicyTemplatePrompts();

    for (const [path, heading, status] of [
      ['/privacy-policy', 'Privacy policy', /Operational information only/u],
      ['/terms-and-conditions', 'Terms and conditions', /Paid purchases are currently unavailable/u],
      ['/refund-cancellation-policy', 'Refund and cancellation policy', /Refund eligibility is reviewed individually/u],
    ]) {
      cleanup();
      window.history.replaceState({}, '', path);
      render(<AppRoutes />);
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
      expect(screen.getByText(status)).toBeTruthy();
      if (path === '/privacy-policy') {
        expect(screen.getByText(/The website requests fonts from Google Fonts/u)).toBeTruthy();
        expect(screen.getByText(/no self-service account deletion feature/u)).toBeTruthy();
        expect(screen.getByText(/If Razorpay is used for future purchases/u)).toBeTruthy();
        expect(screen.getByText(/Sign-in records expire according to the configured session lifetime/u)).toBeTruthy();
        expect(screen.getByText(/Account and learning records do not have a general automatic deletion schedule/u)).toBeTruthy();
      }
      if (path === '/terms-and-conditions') {
        expect(screen.getByText(/MEDNEXORA is operated by Ayush Tyagi as an individual/u)).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Access validity' })).toBeTruthy();
        expect(screen.getByText(/MEDNEXORA will extend access to cover the revised examination date/u)).toBeTruthy();
      }
      expectNoPolicyTemplatePrompts();
    }
  });

  it('shows a real not-found page instead of silently returning the homepage', async () => {
    window.history.replaceState({}, '', '/this-route-does-not-exist');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'This page isn’t here.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Go to homepage/u }).getAttribute('href')).toBe('/');
  });
});
