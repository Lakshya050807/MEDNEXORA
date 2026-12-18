import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { api, MockAuthApiError } = vi.hoisted(() => {
  class MockAuthApiError extends Error {
    constructor(message, status) { super(message); this.status = status; }
  }
  return { api: {
    currentUser: vi.fn(),
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  }, MockAuthApiError };
});

vi.mock('../../src/services/authApi.js', () => ({
  AuthApiError: MockAuthApiError,
  authApi: api,
}));

import { AuthProvider, useAuth } from '../../src/context/AuthContext.jsx';

function AuthProbe() {
  const { status, user, register } = useAuth();
  const [result, setResult] = useState(null);
  const submit = async () => {
    try { setResult(await register({ email: 'student@example.test' })); } catch { /* surfaced by the caller in the app */ }
  };
  return (
    <>
      <span data-testid="auth-status">{status}</span>
      <span data-testid="auth-user">{user?.id ?? 'none'}</span>
      <span data-testid="registration-result">{result?.authenticated === true ? 'authenticated' : result ? 'not-authenticated' : 'none'}</span>
      <button type="button" onClick={submit}>Register</button>
    </>
  );
}

describe('AuthContext registration authentication state', () => {
  beforeEach(() => {
    api.currentUser.mockReset().mockRejectedValue(new MockAuthApiError('Please log in to continue.', 401));
    api.register.mockReset();
    api.login.mockReset();
    api.logout.mockReset();
  });

  afterEach(() => cleanup());

  it('keeps an unverified registration anonymous and does not install its user in context', async () => {
    api.register.mockResolvedValue({
      user: { id: 'unverified-student' },
      authenticated: false,
      message: 'Account created, but its email address is not verified. No student session was created.',
    });
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('auth-status').textContent).toBe('anonymous'));
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    await waitFor(() => expect(screen.getByTestId('registration-result').textContent).toBe('not-authenticated'));
    expect(screen.getByTestId('auth-status').textContent).toBe('anonymous');
    expect(screen.getByTestId('auth-user').textContent).toBe('none');
  });

  it('installs a verified registration as authenticated', async () => {
    api.register.mockResolvedValue({ authenticated: true, user: { id: 'verified-student' } });
    render(<AuthProvider><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('auth-status').textContent).toBe('anonymous'));
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    await waitFor(() => expect(screen.getByTestId('auth-status').textContent).toBe('authenticated'));
    expect(screen.getByTestId('auth-user').textContent).toBe('verified-student');
  });
});
