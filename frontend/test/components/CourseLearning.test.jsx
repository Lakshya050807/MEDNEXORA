import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CourseLearningPage from '../../src/pages/CourseLearningPage.jsx';
import { courseApi } from '../../src/services/courseApi.js';

vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/services/courseApi.js', () => ({
  courseApi: {
    get: vi.fn(), progress: vi.fn(), playback: vi.fn(), lessonContent: vi.fn(), completeLesson: vi.fn(),
  },
}));

const courseId = 'course-1';
const lessonId = 'lesson-1';
const course = {
  id: courseId,
  product: { title: 'Administrator authored course' },
  exam: { name: 'Configured examination' },
  modules: [{ id: 'module-1', title: 'Configured module', lessons: [{ id: lessonId, title: 'Text lesson', description: 'Lesson summary.' }] }],
};

describe('Course learning page', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.history.replaceState({}, '', '/');
  });

  it('loads protected plain-text lesson content and allows completion without a video', async () => {
    courseApi.get.mockResolvedValue({ course });
    courseApi.progress.mockResolvedValue({ progress: { completedLessonIds: [], percent: 0, completedCount: 0, totalLessons: 1 } });
    courseApi.playback.mockResolvedValue({ available: false, message: 'A playable preview is not configured for this lesson.' });
    courseApi.lessonContent.mockResolvedValue({ contentText: 'Lesson notes authored by the administrator.\nSecond line.' });
    courseApi.completeLesson.mockResolvedValue({ progress: { completedLessonIds: [lessonId], percent: 100, completedCount: 1, totalLessons: 1 } });

    render(<CourseLearningPage courseId={courseId} />);

    expect(await screen.findByText(/Lesson notes authored by the administrator/u)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Mark lesson complete/u }).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Mark lesson complete/u }));

    expect(await screen.findByText('Progress saved.')).toBeTruthy();
    expect(courseApi.lessonContent).toHaveBeenCalledWith(courseId, lessonId, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(courseApi.completeLesson).toHaveBeenCalledWith(courseId, lessonId);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('does not enable completion when no video or lesson text is available', async () => {
    courseApi.get.mockResolvedValue({ course });
    courseApi.progress.mockResolvedValue({ progress: { completedLessonIds: [], percent: 0, completedCount: 0, totalLessons: 1 } });
    courseApi.playback.mockResolvedValue({ available: false, message: 'No player is configured.' });
    courseApi.lessonContent.mockResolvedValue({ contentText: '' });

    render(<CourseLearningPage courseId={courseId} />);

    expect(await screen.findByRole('button', { name: /Mark lesson complete/u })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Mark lesson complete/u }).disabled).toBe(true);
    expect(courseApi.completeLesson).not.toHaveBeenCalled();
  });

  it('shows only server-authorized study PDF links for the selected lesson', async () => {
    courseApi.get.mockResolvedValue({ course });
    courseApi.progress.mockResolvedValue({ progress: { completedLessonIds: [], percent: 0, completedCount: 0, totalLessons: 1 } });
    courseApi.playback.mockResolvedValue({ available: false, message: 'No player is configured.' });
    courseApi.lessonContent.mockResolvedValue({ contentText: 'Lesson text.', materials: [{ id: 'pdf-1', title: 'Biology notes', downloadUrl: '/api/student/resources/pdf-1/download' }] });

    render(<CourseLearningPage courseId={courseId} />);

    const link = await screen.findByRole('link', { name: /Download PDF/u });
    expect(link.getAttribute('href')).toBe('/api/student/resources/pdf-1/download');
    expect(screen.getByText(/Requires your own verified access/u)).toBeTruthy();
  });

  it('shows a safe lesson-content load error without exposing it as course material', async () => {
    courseApi.get.mockResolvedValue({ course });
    courseApi.progress.mockResolvedValue({ progress: { completedLessonIds: [], percent: 0, completedCount: 0, totalLessons: 1 } });
    courseApi.playback.mockResolvedValue({ available: false, message: 'No player is configured.' });
    courseApi.lessonContent.mockRejectedValue(new Error('Lesson text could not be loaded.'));

    render(<CourseLearningPage courseId={courseId} />);

    expect((await screen.findByRole('alert')).textContent).toContain('Lesson text could not be loaded.');
    expect(screen.getByRole('button', { name: /Mark lesson complete/u }).disabled).toBe(true);
  });
});
