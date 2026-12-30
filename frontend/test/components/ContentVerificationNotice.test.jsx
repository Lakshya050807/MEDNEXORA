import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ContentVerificationNotice from '../../src/components/ContentVerificationNotice.jsx';

describe('content review notices', () => {
  afterEach(cleanup);

  it('does not display a review badge without a recorded review', () => {
    const { container, rerender } = render(<ContentVerificationNotice material={{}} compact />);
    expect(container.textContent).toBe('');
    rerender(<ContentVerificationNotice material={{ contentVerificationStatus: 'verified' }} />);
    expect(container.textContent).toBe('');
  });

  it('shows a recorded platform review without claiming institutional endorsement', () => {
    render(<ContentVerificationNotice material={{ contentVerificationStatus: 'verified', contentVerifiedAt: '2026-01-01' }} />);
    expect(screen.getByText('VERIFIED BY MEDNEXORA')).toBeTruthy();
    expect(screen.getByText(/does not mean the material is issued or endorsed/u)).toBeTruthy();
  });
});
