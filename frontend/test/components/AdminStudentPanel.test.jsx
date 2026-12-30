import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminStudentPanel from '../../src/components/admin/AdminStudentPanel.jsx';
import { adminApi } from '../../src/services/adminApi.js';

vi.mock('../../src/services/adminApi.js', () => ({
  adminApi: { list: vi.fn(), create: vi.fn() },
}));

const student = {
  id: 'student-1', name: 'Student One', email: 'student@example.test',
  registeredAt: '2026-12-01T10:00:00Z', enrolledCourseCount: 2, activePurchases: 1,
  courseProgressCount: 3, testAttemptCount: 4, lastActivityAt: '2026-12-05T10:00:00Z',
};

describe('admin students panel', () => {
  beforeEach(() => {
    adminApi.list.mockReset().mockResolvedValue({ items: [student], pagination: { page: 1, pages: 2, total: 21 } });
    adminApi.create.mockReset();
  });
  afterEach(() => cleanup());

  it('validates the preview fields and never submits an account creation request', async () => {
    render(<AdminStudentPanel />);
    await screen.findByText('Student One');
    const name = screen.getByLabelText('Student name');
    const email = screen.getByLabelText('Email address');
    const submit = screen.getByRole('button', { name: 'Add Student' });
    expect(submit.disabled).toBe(true);
    expect(screen.getByText(/Account creation is unavailable/u)).toBeTruthy();
    fireEvent.blur(name);
    fireEvent.change(email, { target: { value: 'invalid' } });
    fireEvent.blur(email);
    expect(screen.getByText(/at least two characters/u)).toBeTruthy();
    expect(screen.getByText(/Enter a valid email address/u)).toBeTruthy();
    fireEvent.change(name, { target: { value: 'New Student' } });
    fireEvent.change(email, { target: { value: 'new@example.test' } });
    expect(screen.queryByText(/Enter a valid email address/u)).toBeNull();
    expect(submit.disabled).toBe(true);
    fireEvent.submit(submit.closest('form'));
    expect(adminApi.create).not.toHaveBeenCalled();
  });

  it('opens and closes read-only details using the existing list data', async () => {
    render(<AdminStudentPanel />);
    const button = await screen.findByRole('button', { name: 'View details for Student One' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Hide details for Student One' }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Course progress records', { selector: 'dt' })).toBeTruthy();
    expect(screen.getByText('student@example.test', { selector: 'dd' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide details for Student One' }));
    expect(screen.queryByText('Course progress records', { selector: 'dt' })).toBeNull();
    expect(adminApi.list).toHaveBeenCalledTimes(1);
  });

  it('preserves pagination, search, error and empty states', async () => {
    render(<AdminStudentPanel />);
    await screen.findByText('Student One');
    adminApi.list.mockResolvedValueOnce({ items: [], pagination: { page: 2, pages: 2, total: 21 } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('No student accounts have been registered yet.');
    expect(adminApi.list).toHaveBeenLastCalledWith('students', { page: 2, limit: 20, q: '' }, expect.any(Object));
    adminApi.list.mockRejectedValueOnce(new Error('Could not load'));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search students' }), { target: { value: 'One' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    adminApi.list.mockResolvedValueOnce({ items: [], pagination: { page: 1, pages: 0, total: 0 } });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('No student accounts match this search.');
    await waitFor(() => expect(adminApi.list).toHaveBeenLastCalledWith('students', { page: 1, limit: 20, q: 'One' }, expect.any(Object)));
  });
});
