import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import CourseDetailPage from '../../src/pages/CourseDetailPage.jsx';
import { courseApi } from '../../src/services/courseApi.js';
import { useCart } from '../../src/context/CartContext.jsx';

vi.mock('../../src/services/courseApi.js', () => ({ courseApi: { get: vi.fn(), getPreviewPlayback: vi.fn() } }));
vi.mock('../../src/context/CartContext.jsx', () => ({ useCart: vi.fn() }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/SiteFooter.jsx', () => ({ default: () => null }));

const course = {
  id: 'course-1',
  category: 'B.Sc. Nursing',
  lessonCount: 0,
  subjects: [],
  modules: [],
  product: { id: 'product-1', slug: 'published-course', title: 'Configured course', currentPricePaise: 10000, isFree: false },
};

describe('course purchase availability', () => {
  beforeEach(() => {
    courseApi.get.mockResolvedValue({ course });
    useCart.mockReturnValue({ paidPurchasesEnabled: false });
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('does not show a purchase action when paid purchases are closed', async () => {
    render(<CourseDetailPage courseId={course.id} />);
    expect(await screen.findByRole('heading', { name: 'Configured course' })).toBeTruthy();
    expect(screen.getByText(/Paid purchases are currently unavailable/u)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /purchase course/i })).toBeNull();
    expect(screen.getByRole('link', { name: 'Already enrolled?' })).toBeTruthy();
  });

  it('shows the existing purchase navigation only after a true launch status', async () => {
    useCart.mockReturnValue({ paidPurchasesEnabled: true });
    render(<CourseDetailPage courseId={course.id} />);
    expect(await screen.findByRole('link', { name: /purchase course/i })).toBeTruthy();
  });
});
