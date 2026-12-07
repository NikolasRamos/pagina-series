import { describe, expect, it } from 'vitest';

describe('tooling', () => {
  it('runs tests in a browser-like environment', () => {
    expect(typeof window).toBe('object');
    expect(localStorage).toBeDefined();
  });
});
