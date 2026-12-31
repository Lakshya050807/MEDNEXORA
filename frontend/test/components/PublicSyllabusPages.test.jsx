import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import AppRoutes from '../../src/routes/AppRoutes.jsx';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));

const biologyTitles = [
  'The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom',
  'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Structural Organisation in Animals',
  'Cell: The Fundamental Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division',
  'Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth and Development',
  'Respiration and Exchange of Gases', 'Body Fluids and Circulation',
  'Excretory Products and their Elimination', 'Locomotion and Movement',
  'Neural Control and Co-ordination', 'Chemical Coordination and Integration',
];

const class12Titles = {
  Biology: [
    'Reproduction in Flouring Plant', 'Human Reproduction', 'Reproduction Health',
    'Principal of Inheritance and Variation', 'Molecular Basis of Inheritance', 'EVOLUTION',
    'HUMAM HEALTH AMD INHERITANCE', 'MICROBES IN HUMAN WELFARE',
    'BIOTECHNOLOGY:PRINCIPLE AND PROCESSES', 'BIO TECHNOLOGY AND ITS APPLICATION',
    'ORGANISMS AND POPULATIONS', 'ECOSYSTEM', 'BIODIVERSITY AND CONSERVATION',
  ],
  Physics: [
    'Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity',
    'Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction (EMI)',
    'Alternating Current', 'Electromagnetic Waves', 'Ray Optics and Optical Instruments',
    'Wave Optics', 'Dual Nature of Radiation and Matter', 'Atoms', 'Nuclei',
    'Semiconductor Electronics: Materials, Devices and Simple',
  ],
  Chemistry: [
    'SOLUTION', 'ELECTROCHEMISTRY', 'CHEMICAL KINETICS', 'THE d and f-BLOCK ELEMENTS',
    'COORDINATION COMPOUNDS', 'Haloalkanes and Haloarenes', 'Alcohols, Phenols and Ethers',
    'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules',
  ],
};

describe('public RUHS syllabus routes', () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
  });

  it.each([
    '/ruhs-bsc-nursing-entrance',
    '/ruhs-bsc-nursing-entrance/syllabus',
  ])('provides the public syllabus hub at %s with self-canonical metadata and no account or checkout controls', async (path) => {
    window.history.replaceState({}, '', path);
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: /RUHS B\.Sc\. Nursing Entrance syllabus references/i })).toBeTruthy();
    expect(document.title).toMatch(/RUHS B\.Sc\. Nursing Entrance Syllabus References/u);
    expect(document.head.querySelector('link[rel="canonical"]')?.href).toBe(`${window.location.origin}${path}`);
    expect(document.head.querySelector('meta[name="robots"]')?.content).toBe('index, follow');
    const syllabusLinks = screen.getAllByRole('link', { name: /View chapter list/u });
    expect(syllabusLinks).toHaveLength(2);
    expect(syllabusLinks[0].getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus/biology');
    expect(syllabusLinks[1].getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb');
    expect(screen.getByRole('link', { name: 'RUHS syllabus references' }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus');
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('button', { name: /buy|checkout|purchase|log in|register/iu })).toBeNull();
    expect(screen.getByText(/MEDNEXORA is an independent learning platform for RUHS entrance preparation\./u)).toBeTruthy();
    expect(screen.queryByText(/does not claim official endorsement/u)).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByText(/not independently verified|source wording may contain/iu)).toBeNull();
  });

  it('renders all 19 Class 11 Biology titles anonymously without a planning disclaimer', async () => {
    window.history.replaceState({}, '', '/ruhs-bsc-nursing-entrance/syllabus/biology');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Biology – Class 11 Chapter List' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Biology Class 11 chapter list' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(19);
    biologyTitles.forEach((title, index) => expect(items[index].textContent).toContain(title));
    expect(screen.queryByText(/Use this chapter list for study planning|Consult official examination notices/iu)).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByText(/Source wording notes/u)).toBeNull();
    expect(screen.queryByText(/appears to be a spelling error/u)).toBeNull();
    expect(screen.getByRole('link', { name: 'RUHS B.Sc. Nursing Entrance' }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance');
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('button', { name: /buy|checkout|purchase|log in|register/iu })).toBeNull();
  });

  it('renders all Class 12 PCB entries, retains incomplete source wording, and requires no purchase', async () => {
    window.history.replaceState({}, '', '/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Class 12 PCB Chapter List' })).toBeTruthy();
    for (const [subject, titles] of Object.entries(class12Titles)) {
      const list = screen.getByRole('list', { name: `${subject} Class 12 chapter list` });
      const items = within(list).getAllByRole('listitem');
      expect(items).toHaveLength(titles.length);
      titles.forEach((title, index) => expect(items[index].textContent).toContain(title));
    }
    expect(screen.queryByText(/source PDF does not identify an education board|Consult the relevant authority/u)).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByText(/Source wording notes/u)).toBeNull();
    expect(screen.getByText(/Browse Biology, Physics and Chemistry chapter titles from the supplied reference PDF/u)).toBeTruthy();
    expect(screen.queryByText(/incomplete final Physics entry|not independently verified/iu)).toBeNull();
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.queryByRole('button', { name: /buy|checkout|purchase|log in|register/iu })).toBeNull();
  });

  it('does not issue API requests while serving the public reference pages', async () => {
    const fetchSpy = vi.spyOn(window, 'fetch');
    for (const path of [
      '/ruhs-bsc-nursing-entrance/syllabus/biology',
      '/ruhs-bsc-nursing-entrance/syllabus/class-12-pcb',
    ]) {
      window.history.replaceState({}, '', path);
      const view = render(<AppRoutes />);
      await screen.findByRole('heading', { name: /Chapter List/u });
      view.unmount();
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
