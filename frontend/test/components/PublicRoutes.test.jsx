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

  it('shows clearly marked owner-confirmation placeholders for policy pages', async () => {
    window.history.replaceState({}, '', '/refund-cancellation-policy');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Refund and cancellation policy' })).toBeTruthy();
    expect(screen.getByText(/Draft placeholder/u)).toBeTruthy();
    expect(screen.getByText(/no refund period, eligibility rule or promise is stated here/u)).toBeTruthy();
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
    expect(screen.getByText(/do not include passwords, one-time codes, or payment card details/u)).toBeTruthy();
    contact.unmount();

    window.history.replaceState({}, '', '/products-and-pricing');
    render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'Products and pricing' })).toBeTruthy();
    expect(screen.getByText(/No confirmed product or price is being offered for purchase/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Products and pricing' }).getAttribute('href')).toBe('/products-and-pricing');
  });

  it('keeps FAQ and legal policy drafts clearly marked pending owner review', async () => {
    window.history.replaceState({}, '', '/faq');
    render(<AppRoutes />);
    expect(await screen.findByText(/no approved answers/i)).toBeTruthy();
    expect(screen.getByText(/Owner confirmation required: provide the actual registration requirements/i)).toBeTruthy();
  });

  it('shows a real not-found page instead of silently returning the homepage', async () => {
    window.history.replaceState({}, '', '/this-route-does-not-exist');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'This page isn’t here.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Go to homepage/u }).getAttribute('href')).toBe('/');
  });
});
