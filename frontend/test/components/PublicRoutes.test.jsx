import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import AppRoutes from '../../src/routes/AppRoutes.jsx';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));

describe('public information and fallback routes', () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('shows a clear refund-policy status without raw drafting prompts or invented terms', async () => {
    window.history.replaceState({}, '', '/refund-cancellation-policy');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Refund and cancellation policy' })).toBeTruthy();
    expect(screen.getByText(/terms have not been finalized/u)).toBeTruthy();
    expect(screen.getByText(/Contacting support does not itself confirm refund eligibility/u)).toBeTruthy();
    expect(document.querySelector('main').textContent).not.toMatch(/\[[^\]]+\]|Insert the owner-approved|Draft placeholder/u);
  });

  it('shows the supplied operator and support contact without claiming affiliation or an address', async () => {
    window.history.replaceState({}, '', '/about');
    const { unmount } = render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'About MEDNEXORA' })).toBeTruthy();
    expect(screen.getByText(/operated by Ayush Tyagi as an individual/u)).toBeTruthy();
    expect(screen.getByText(/No accreditation, institutional affiliation, or official examination-board status is claimed/u)).toBeTruthy();
    unmount();

    window.history.replaceState({}, '', '/contact');
    const contact = render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Contact MEDNEXORA' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'contact@mednexora.site' }).getAttribute('href')).toBe('mailto:contact@mednexora.site');
    expect(screen.getByRole('link', { name: 'mednexora.site' }).getAttribute('href')).toBe('https://mednexora.site');
    expect(screen.getByText(/operated by Ayush Tyagi as an individual\. It is not a registered company or LLP/u)).toBeTruthy();
    expect(screen.getByText(/registration, sign-in, or account-access help/u)).toBeTruthy();
    expect(screen.getByText(/published learning materials, catalogue availability, or a content correction/u)).toBeTruthy();
    expect(screen.getByText(/product availability, displayed pricing, or a payment question/u)).toBeTruthy();
    expect(screen.getByText(/refund or cancellation enquiry/u)).toBeTruthy();
    expect(screen.getByText(/do not include your password or authentication codes/iu)).toBeTruthy();
    expect(screen.getByText(/never send payment-card details or security codes/iu)).toBeTruthy();
    contact.unmount();

    window.history.replaceState({}, '', '/products-and-pricing');
    render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Products and pricing' })).toBeTruthy();
    expect(screen.getByText(/No confirmed product or price is being offered for purchase/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Products and pricing' }).getAttribute('href')).toBe('/products-and-pricing');
  });

  it('keeps FAQ and legal policy pages factual, visibly pending review, and free of template prompts', async () => {
    window.history.replaceState({}, '', '/faq');
    render(<AppRoutes />);
    expect(await screen.findByText(/Commercial and legal terms are still being finalized/i)).toBeTruthy();
    expect(screen.getByText(/The form asks for a name, email address, and password/i)).toBeTruthy();
    expect(document.querySelector('main').textContent).not.toMatch(/\[[^\]]+\]|Owner confirmation required:/u);

    for (const [path, heading, status] of [
      ['/privacy-policy', 'Privacy policy', /Interim information — not a final legal policy/u],
      ['/terms-and-conditions', 'Terms and conditions', /Draft for operator and legal review/u],
      ['/refund-cancellation-policy', 'Refund and cancellation policy', /terms have not been finalized/u],
    ]) {
      cleanup();
      window.history.replaceState({}, '', path);
      render(<AppRoutes />);
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
      expect(screen.getByText(status)).toBeTruthy();
      expect(document.querySelector('main').textContent).not.toMatch(/\[[^\]]+\]|Describe the |Insert the owner-approved|Add the approved/u);
    }
  });

  it('shows a real not-found page instead of silently returning the homepage', async () => {
    window.history.replaceState({}, '', '/this-route-does-not-exist');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'This page isn’t here.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Go to homepage/u }).getAttribute('href')).toBe('/');
  });
});
