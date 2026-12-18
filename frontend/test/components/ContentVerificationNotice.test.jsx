import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ContentVerificationNotice from '../../src/components/ContentVerificationNotice.jsx';

describe('academic material verification labels', () => {
  afterEach(() => cleanup());

  it('defaults missing review status to an unverified warning with available source and dates', () => {
    render(<ContentVerificationNotice material={{ contentSource: 'Owner supplied source', contentUploadedAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z' }} />);
    expect(screen.getByText('UNVERIFIED MATERIAL')).toBeTruthy();
    expect(screen.getByText(/not been independently checked for accuracy or completeness/u)).toBeTruthy();
    expect(screen.getByText('Owner supplied source')).toBeTruthy();
    expect(screen.getByText(/Uploaded/u)).toBeTruthy();
    expect(screen.getByText(/Last updated/u)).toBeTruthy();
  });

  it('does not call reviewed content institution-issued or institution-endorsed', () => {
    render(<ContentVerificationNotice material={{ contentVerificationStatus: 'verified', contentVerifiedAt: '2026-12-01T00:00:00.000Z' }} />);
    expect(screen.getByText('VERIFIED BY MEDNEXORA')).toBeTruthy();
    expect(screen.getByText(/does not mean the material is issued or endorsed by an educational institution/u)).toBeTruthy();
  });
});
