import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import AppRoutes from '../../src/routes/AppRoutes.jsx';
import HomePage from '../../src/pages/HomePage.jsx';
import { catalogApi } from '../../src/services/catalogApi.js';

vi.mock('../../src/services/catalogApi.js', () => ({
  catalogApi: {
    getSemesterCatalog: vi.fn(),
    listProducts: vi.fn(),
    listExams: vi.fn(),
    listSubjects: vi.fn(),
  },
}));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => <span aria-hidden="true" /> }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => <header /> }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => <footer /> }));
vi.mock('../../src/components/CategoryCard.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/ProductCard.jsx', () => ({ default: () => null }));

const publishedCatalogue = {
  program: { id: 'programme-1', name: 'B.Sc. Nursing', slug: 'bsc-nursing', publicationStatus: 'published' },
  semester: { id: 'semester-1', name: '1st Semester', semesterNumber: 1, academicProgram: 'programme-1', publicationStatus: 'published' },
  subjects: [
    { id: 'subject-1', academicSemesterId: 'semester-1', name: 'Configured Subject', slug: 'configured-subject', description: 'Admin-provided description.', sortOrder: 0 },
    { id: 'subject-2', academicSemesterId: 'semester-1', name: 'Second Configured Subject', slug: 'second-configured-subject', description: '', sortOrder: 1 },
  ],
  courses: [{
    id: 'course-1',
    courseType: 'video-course',
    subjects: [{ id: 'subject-1', name: 'Configured Subject' }],
    lessonCount: 2,
    durationMinutes: 80,
    outline: ['Admin-provided course outline'],
    product: { id: 'product-1', title: 'Configured Course', description: 'Admin-provided course description.', currentPricePaise: 55000, isFree: false },
  }],
};

describe('B.Sc. Nursing 1st Semester section', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    catalogApi.getSemesterCatalog.mockResolvedValue(publishedCatalogue);
    catalogApi.listProducts.mockResolvedValue({ items: [] });
    catalogApi.listExams.mockResolvedValue([]);
    catalogApi.listSubjects.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.history.replaceState({}, '', '/');
  });

  it('foregrounds RUHS resources without a Semester 1 teaser or catalogue request', async () => {
    render(<HomePage />);
    expect(screen.getByRole('heading', { name: 'Prepare for the RUHS B.Sc. Nursing entrance.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Explore syllabus references/u }).getAttribute('href')).toBe('/ruhs-bsc-nursing-entrance/syllabus');
    expect(screen.getByRole('link', { name: /Contact support/u }).getAttribute('href')).toBe('/contact');
    await screen.findByRole('heading', { name: 'No published resources match' });
    expect(screen.queryByRole('heading', { name: 'Other academic programmes.' })).toBeNull();
    expect(screen.queryByRole('link', { name: /View Semester 1 catalogue/u })).toBeNull();
    expect(screen.getByText(/The subject-course format includes chapter notes, MCQ practice, chapter tests and progress tracking/)).toBeTruthy();
    expect(screen.queryByText(/planned online courses/iu)).toBeNull();
    expect(catalogApi.getSemesterCatalog).not.toHaveBeenCalled();
  });

  it('does not request the Semester 1 catalogue when the homepage catalogue fails', async () => {
    catalogApi.listProducts.mockRejectedValue(new Error('Catalogue unavailable.'));
    render(<HomePage />);
    await screen.findByRole('heading', { name: 'Catalogue unavailable' });
    expect(catalogApi.getSemesterCatalog).not.toHaveBeenCalled();
  });

  it('treats the old Express Cannot GET response as unavailable catalogue data, not a successful empty result', async () => {
    catalogApi.getSemesterCatalog.mockRejectedValueOnce({
      name: 'CatalogApiError',
      status: 404,
      message: 'The catalogue request could not be completed.',
    });
    window.history.replaceState({}, '', '/bsc-nursing/semester-1');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'No semester catalogue is listed' })).toBeTruthy();
    expect(screen.getByText(/There are no published subjects or courses in this Semester 1 catalogue/u)).toBeTruthy();
    expect(screen.queryByText(/No published courses yet/u)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Anatomy|Physiology|Microbiology/u)).toBeNull();
  });

  it('routes the dedicated page and renders only catalogue-provided subjects and courses', async () => {
    window.history.replaceState({}, '', '/bsc-nursing/semester-1');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'Configured Subject' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Configured Course' })).toBeTruthy();
    expect(screen.getAllByText(/₹550/u)).toHaveLength(2);
    expect(screen.getByText('Admin-provided course outline')).toBeTruthy();
    const subjectCourses = screen.getByRole('list', { name: 'Published courses for Configured Subject' });
    expect(subjectCourses.querySelector('a').getAttribute('href')).toBe('/courses/course-1');
    expect(subjectCourses.textContent).toContain('Configured Course');
    expect(subjectCourses.textContent).toContain('₹550');
    expect(screen.getByText('No courses are listed for this subject.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Course details and access options/u }).getAttribute('href')).toBe('/courses/course-1');
    const firstSubject = screen.getByRole('heading', { name: 'Configured Subject' }).closest('article');
    expect(within(firstSubject).getByRole('link', { name: 'Notes and study materials' }).getAttribute('href')).toBe('/study-material?academicSemesterId=semester-1&subjectId=subject-1');
    expect(within(firstSubject).getByRole('link', { name: 'Practice questions and MCQs' }).getAttribute('href')).toBe('/practice?academicSemesterId=semester-1&subjectId=subject-1');
    expect(catalogApi.getSemesterCatalog).toHaveBeenCalledWith('bsc-nursing', 1, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('shows a useful empty state without inventing subjects or study materials', async () => {
    catalogApi.getSemesterCatalog.mockResolvedValue({ subjects: [], courses: [] });
    window.history.replaceState({}, '', '/bsc-nursing/semester-1');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'No subjects are listed' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'No courses are listed' })).toBeTruthy();
    expect(screen.queryByText('Anatomy')).toBeNull();
  });

  it('shows the content-preparation empty state when the programme or semester is not published', async () => {
    catalogApi.getSemesterCatalog.mockRejectedValueOnce({
      name: 'CatalogApiError',
      status: 404,
      message: 'The semester catalogue was not found.',
    });
    window.history.replaceState({}, '', '/bsc-nursing/semester-1');
    render(<AppRoutes />);

    expect(await screen.findByRole('heading', { name: 'No semester catalogue is listed' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'No published courses yet' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('The semester catalogue was not found.')).toBeNull();
    expect(screen.queryByText('Anatomy')).toBeNull();
  });

  it('shows a safe error state and allows retry', async () => {
    catalogApi.getSemesterCatalog.mockRejectedValueOnce(new Error('Catalogue service unavailable.'));
    window.history.replaceState({}, '', '/bsc-nursing/semester-1');
    render(<AppRoutes />);

    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Configured Subject' })).toBeTruthy());
    expect(catalogApi.getSemesterCatalog).toHaveBeenCalledTimes(2);
  });
});
