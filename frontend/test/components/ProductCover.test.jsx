import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ProductCover from '../../src/components/ProductCover.jsx';

describe('product cover fallback', () => {
  it('uses neutral MEDNEXORA learning branding when no exam or subject context is supplied', () => {
    render(<ProductCover product={{ title: 'Published resource' }} />);
    expect(screen.getByText('MEDNEXORA LEARNING')).toBeTruthy();
    expect(screen.queryByText('COMPETITIVE EXAM PREP')).toBeNull();
  });
});
