import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import AppRoutes from '../../src/routes/AppRoutes.jsx';
import { catalogApi } from '../../src/services/catalogApi.js';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/services/catalogApi.js', () => ({
  catalogApi: { getExam: vi.fn(), listExams: vi.fn(), listProducts: vi.fn() },
}));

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
    vi.resetAllMocks();
  });

  it('serves the supplied Biology Class 11 chapter list as anonymous free public content', async () => {
    window.history.replaceState({}, '', '/ruhs-bsc-nursing-entrance/syllabus/biology');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Biology – Class 11 Chapter List' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Biology Class 11 chapter list' });
    const chapterTitles = [
      'The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom',
      'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Structural Organisation Animals',
      'Cell : The Fundamental Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division',
      'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth and Development',
      'Respiration and Exchange of Gases', 'Body Fuids and Circulation', 'Excretory Product and Their Elimination',
      'Locomotion and Movement', 'Neural Control and Co-ordination', 'Chemical Co-ordinatino and Integration',
    ];
    expect(list.querySelectorAll('li')).toHaveLength(19);
    for (const title of chapterTitles) expect(list.textContent).toContain(title);
    expect(screen.getByText(/not yet been independently verified as the complete official RUHS/u)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /log in|register|buy|checkout|purchase/iu })).toBeNull();
    expect(catalogApi.getExam).not.toHaveBeenCalled();
    expect(catalogApi.listProducts).not.toHaveBeenCalled();
    expect(document.title).toBe('Biology – Class 11 Chapter List — MEDNEXORA');
  });

  it('exposes the RUHS information path from target examinations without requiring catalogue data', async () => {
    catalogApi.listExams.mockResolvedValueOnce([]);
    window.history.replaceState({}, '', '/target-exams');
    const targetExams = render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: 'RUHS B.Sc. Nursing Entrance' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /View RUHS entrance information/u }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance');
    expect(screen.queryByText(/government competitive examinations?/iu)).toBeNull();
    targetExams.unmount();

    catalogApi.getExam.mockRejectedValueOnce(Object.assign(new Error('Not found'), { status: 404 }));
    window.history.replaceState({}, '', '/ruhs-bsc-nursing-entrance');
    render(<AppRoutes />);
    expect(await screen.findByRole('heading', { name: /Prepare with focus for B\.Sc\. Nursing entrance/u })).toBeTruthy();
    expect(screen.getByRole('link', { name: /View Biology chapter list/u }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus/biology');
    expect(document.title).toBe('RUHS B.Sc. Nursing Entrance Preparation — MEDNEXORA');
  });

  it('shows a clear refund-policy status without raw drafting prompts or invented terms', async () => {
    window.history.replaceState({}, '', '/refund-cancellation-policy');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Refund and cancellation policy' })).toBeTruthy();
    expect(screen.getByText(/Paid purchases are currently unavailable/u)).toBeTruthy();
    expect(screen.getByText(/Contacting support does not itself confirm eligibility/u)).toBeTruthy();
    expectNoPolicyTemplatePrompts();
    expect(document.querySelector('.site-footer').textContent).not.toMatch(/awaiting owner confirmation/iu);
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
    expect(screen.getByText(/Paid purchases are currently unavailable/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Products and pricing' }).getAttribute('href')).toBe('/products-and-pricing');
  });

  it('keeps FAQ and legal policy pages factual, clearly interim where needed, and free of template prompts', async () => {
    window.history.replaceState({}, '', '/faq');
    render(<AppRoutes />);
    expect(await screen.findByText(/Registration availability is controlled by the live service/i)).toBeTruthy();
    expect(screen.getByText(/form asks for a name, email address, and password/i)).toBeTruthy();
    expectNoPolicyTemplatePrompts();

    for (const [path, heading, status] of [
      ['/privacy-policy', 'Privacy policy', /Operational information only/u],
      ['/terms-and-conditions', 'Terms and conditions', /Paid purchases are currently unavailable/u],
      ['/refund-cancellation-policy', 'Refund and cancellation policy', /does not promise refund eligibility/u],
    ]) {
      cleanup();
      window.history.replaceState({}, '', path);
      render(<AppRoutes />);
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
      expect(screen.getByText(status)).toBeTruthy();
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
