import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import CourseCatalogPage from '../../src/pages/CourseCatalogPage.jsx';
import { courseApi } from '../../src/services/courseApi.js';

vi.mock('../../src/services/courseApi.js', () => ({
  courseApi: { list: vi.fn() },
}));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));

describe('course catalogue', () => {
  beforeEach(() => {
    courseApi.list.mockResolvedValue({ items: [] });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('does not display unapproved hard-coded course or subject content when the catalogue is empty', async () => {
    const { container } = render(<CourseCatalogPage />);

    expect(await screen.findByRole('heading', { name: 'No published courses yet' })).toBeTruthy();
    expect(screen.getByText(/after course information is added and published/u)).toBeTruthy();
    expect(screen.getByText(/content has been independently reviewed/u)).toBeTruthy();
    expect(container.querySelector('.course-coming-soon-art')).toBeNull();
    expect(screen.queryByText(/Physics|Chemistry|Biology/u)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'B.Sc. Nursing Entrance Preparation' })).toBeNull();
    await waitFor(() => expect(courseApi.list).toHaveBeenCalled());
    expect(screen.queryByRole('link', { name: /Enroll|Buy|View course/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Enroll|Buy|Purchase/i })).toBeNull();
  });

  it('renders published course category, price, and the API-provided subject tags', async () => {
    courseApi.list.mockResolvedValue({ items: [{
      id: 'course-1',
      courseType: 'video-course',
      category: 'Government Competitive Exam Preparation',
      lessonCount: 0,
      durationMinutes: null,
      subjects: [{ id: 'physics', name: 'Physics' }],
      product: { title: 'Published Physics course', slug: 'bsc-nursing-entrance-preparation', description: 'Published course description.', currentPricePaise: 50000, isFree: false },
    }] });

    render(<CourseCatalogPage />);

    expect(await screen.findByRole('heading', { name: 'Published Physics course' })).toBeTruthy();
    expect(screen.getByText('Government Competitive Exam Preparation')).toBeTruthy();
    expect(screen.getAllByText('Physics').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Course outline in progress')).toBeTruthy();
    expect(screen.getByRole('link', { name: /View course/i })).toBeTruthy();
    expect(screen.queryByText('Draft · not available for enrollment')).toBeNull();
  });
});
