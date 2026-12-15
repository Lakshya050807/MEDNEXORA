import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import TargetExamsPage from '../../src/pages/TargetExamsPage.jsx';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));
vi.mock('../../src/services/catalogApi.js', () => ({
  catalogApi: {
    listExams: vi.fn(),
    getExam: vi.fn(),
  },
}));

import { catalogApi } from '../../src/services/catalogApi.js';

describe('examination catalogue language', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it('keeps configured exam records available without presenting generic exam-preparation claims', async () => {
    catalogApi.listExams.mockResolvedValueOnce([{ id: 'exam-1', name: 'Configured examination', region: 'India' }]);

    render(<TargetExamsPage />);

    expect(await screen.findByRole('heading', { name: 'Browse configured examinations.' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Configured examination' })).toBeTruthy();
    expect(screen.getByText('India · Examination')).toBeTruthy();
    expect(screen.queryByText(/government competitive exam preparation/i)).toBeNull();
  });

  it('shows a truthful empty state without inventing examination content', async () => {
    catalogApi.listExams.mockResolvedValueOnce([]);

    render(<TargetExamsPage />);

    expect(await screen.findByRole('heading', { name: 'No published target exams yet' })).toBeTruthy();
    expect(screen.getByText(/after an administrator publishes an examination configuration/u)).toBeTruthy();
  });
});
