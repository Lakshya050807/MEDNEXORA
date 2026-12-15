import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import FlagshipCourseOverviewPage from '../../src/pages/FlagshipCourseOverviewPage.jsx';
import AppRoutes from '../../src/routes/AppRoutes.jsx';
import { courseApi } from '../../src/services/courseApi.js';

vi.mock('../../src/services/courseApi.js', () => ({
  courseApi: { flagshipPreview: vi.fn() },
}));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));

describe('flagship course overview', () => {
  beforeEach(() => {
    courseApi.flagshipPreview.mockResolvedValue({ preview: null });
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
    vi.clearAllMocks();
  });

  it('shows the content-preparation state without inventing course or subject details', async () => {
    render(<FlagshipCourseOverviewPage />);

    expect(await screen.findByRole('heading', { name: 'Course content is being prepared' })).toBeTruthy();
    expect(screen.getByText(/No course subjects or materials are listed here yet/u)).toBeTruthy();
    expect(screen.queryByText(/Physics|Chemistry|Biology/u)).toBeNull();
    expect(screen.getByRole('link', { name: /View Semester 1 catalogue/u }).getAttribute('href')).toBe('/bsc-nursing/semester-1');
    expect(screen.queryByRole('button', { name: /purchase|enroll|checkout/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /purchase|enroll|checkout/i })).toBeNull();
    expect(courseApi.flagshipPreview).not.toHaveBeenCalled();
  });

  it('routes the dedicated overview URL to the draft preview page', async () => {
    window.history.pushState({}, '', '/courses/bsc-nursing-entrance-preparation/overview');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Course content is being prepared' })).toBeTruthy();
  });
});
