import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import StudentDashboardPage from '../../src/pages/StudentDashboardPage.jsx';
import { authApi } from '../../src/services/authApi.js';

vi.mock('../../src/services/authApi.js', () => {
  class AuthApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
  return { AuthApiError, authApi: { studentDashboard: vi.fn() } };
});
vi.mock('../../src/context/AuthContext.jsx', () => {
  const refreshSession = vi.fn();
  return { useAuth: () => ({ user: { name: 'Asha Student' }, refreshSession }) };
});
vi.mock('../../src/components/SiteHeader.jsx', () => ({ default: () => null }));
vi.mock('../../src/components/Icon.jsx', () => ({ default: () => null }));

describe('student My Library', () => {
  beforeEach(() => {
    authApi.studentDashboard.mockResolvedValue({
    user: { name: 'Asha Student', email: 'asha@example.test' },
    dashboard: {
      summary: {},
      purchased: {
        courses: [],
        materials: [
          { id: 'biology-free', title: 'Biology revision notes', description: 'Biology notes.', resourceType: 'notes', accessSource: 'free', acquiredAt: '2026-11-01T00:00:00Z', subject: 'Biology', exam: 'Configured exam', readerAvailable: true, readerUrl: '/api/student/resources/biology-free/read' },
          { id: 'physics-paid', title: 'Physics formula sheets', description: 'Physics formulas.', resourceType: 'notes', accessSource: 'purchase', acquiredAt: '2026-11-02T00:00:00Z', subject: 'Physics', exam: 'Configured exam', readerAvailable: true, readerUrl: '/api/student/resources/physics-paid/read' },
        ],
      },
      recentAttempts: [], analytics: {}, orders: [], freePractice: { questionBanks: [], mockTests: [] },
    },
    });
  });

  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('shows free and purchased access and filters library items by search', async () => {
    render(<StudentDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Your study materials' })).toBeTruthy();
    expect(screen.getByText(/Free access · Study notes/)).toBeTruthy();
    expect(screen.getByText(/Purchased · Study notes/)).toBeTruthy();
    const readLinks = screen.getAllByRole('link', { name: 'Read PDF' });
    expect(readLinks[0].getAttribute('href')).toBe('/student/library/biology-free/read');
    expect(readLinks.every((link) => !link.getAttribute('href').startsWith('/api/'))).toBe(true);

    fireEvent.change(screen.getByLabelText('Search your library'), { target: { value: 'Physics' } });
    expect(await screen.findByRole('heading', { name: /Physics formula sheets/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Biology revision notes/ })).toBeNull();
  });

  it('labels partially refunded orders clearly in the student dashboard', async () => {
    authApi.studentDashboard.mockResolvedValueOnce({
      user: { name: 'Asha Student', email: 'asha@example.test' },
      dashboard: {
        summary: {}, purchased: { courses: [], materials: [] }, recentAttempts: [], analytics: {},
        orders: [{ id: 'order-partial-1', status: 'partially_refunded', amountPaise: 12000, createdAt: '2026-11-06T00:00:00Z', items: [{ title: 'Biology notes' }] }],
        freePractice: { questionBanks: [], mockTests: [] },
      },
    });
    render(<StudentDashboardPage />);
    expect(await screen.findByText('Partially refunded')).toBeTruthy();
  });

  it('summarizes purchased subject and combo listings and only shows mocks returned by the dashboard', async () => {
    authApi.studentDashboard.mockResolvedValueOnce({
      user: { name: 'Student' }, dashboard: {
        purchased: { courses: [], materials: [
          { id: 'physics', title: 'Physics notes', subject: 'Physics', accessSource: 'purchase', resourceType: 'notes' },
          { id: 'chemistry', title: 'Chemistry notes', subject: 'Chemistry', accessSource: 'purchase', resourceType: 'notes' },
          { id: 'biology', title: 'Biology notes', subject: 'Biology', accessSource: 'free', resourceType: 'notes' },
          { id: 'combo', title: 'Complete Combo', accessSource: 'purchase', resourceType: 'bundle', detailUrl: '/products/combo' },
        ] },
        freePractice: { questionBanks: [], mockTests: [{ id: 'mock', title: 'Listed mock', questionCount: 20 }] },
      },
    });
    render(<StudentDashboardPage />);
    const summary = (await screen.findByRole('heading', { name: 'Subject and bundle access' })).closest('section');
    const card = (name) => within(within(summary).getByRole('heading', { name }).closest('article'));
    expect(card('Physics').getByText('1 purchased resource listed')).toBeTruthy();
    expect(card('Chemistry').getByText('1 purchased resource listed')).toBeTruthy();
    expect(card('Biology').getByText('No subject-specific purchase listed')).toBeTruthy();
    expect(card('Complete Combo').getByText('Purchased bundle listed')).toBeTruthy();
    expect(card('Complete Combo').getByRole('link', { name: /View bundle/u }).getAttribute('href')).toBe('/products/combo');
    expect(screen.getByText('Listed mock')).toBeTruthy();
    expect(screen.getByText('1 test listed for your account')).toBeTruthy();
    expect(authApi.studentDashboard).toHaveBeenCalledTimes(1);
  });

  it('shows empty access without advertising mock availability, then allows retry after an error', async () => {
    authApi.studentDashboard.mockRejectedValueOnce(new Error('Dashboard temporarily unavailable'));
    authApi.studentDashboard.mockResolvedValueOnce({ user: { name: 'Student' }, dashboard: {
      purchased: { courses: [], materials: [{ id: 'free-combo', title: 'Complete Combo', resourceType: 'bundle', accessSource: 'free' }] },
      freePractice: { questionBanks: [], mockTests: [] },
    } });
    render(<StudentDashboardPage />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Try again/u }));
    expect(await screen.findByText('No Complete Combo bundle listed')).toBeTruthy();
    expect(screen.getByText('No mock tests are currently listed for your account.')).toBeTruthy();
    expect(screen.queryByText('Available mock tests')).toBeNull();
  });
});
