import { describe, expect, it } from 'vitest';
import { computeRemainingSeconds, formatCountdown } from '../time';

describe('time utilities', () => {
  it('computes remaining seconds from expiresAt without resetting', () => {
    const now = Date.parse('2026-11-26T12:00:00.000Z');
    const expiresAt = '2026-11-26T12:30:00.000Z';

    expect(computeRemainingSeconds(expiresAt, now)).toBe(1800);
    expect(computeRemainingSeconds(expiresAt, now + 5000)).toBe(1795);
    expect(computeRemainingSeconds(expiresAt, now + 1805 * 1000)).toBe(0);
  });

  it('formats countdowns cleanly', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(1800)).toBe('30:00');
    expect(formatCountdown(3661)).toBe('01:01:01');
  });
});
