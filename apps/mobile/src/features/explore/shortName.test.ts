import { describe, expect, it } from 'vitest';

import { shortVenueName } from './shortName';

describe('shortVenueName', () => {
  it('keeps a university its full word and leaves out the campus', () => {
    expect(shortVenueName('Koç Üniversitesi Rumelifeneri')).toBe('Koç Üniversitesi');
  });

  it('leaves a long name whole: the line cuts it at its edge', () => {
    expect(shortVenueName('İstanbul Gelişim Üniversitesi')).toBe('İstanbul Gelişim Üniversitesi');
  });

  it('writes the set long words short', () => {
    expect(shortVenueName('Moda Caddesi Kahve')).toBe('Moda Cad. Kahve');
  });

  it('leaves a short name as it is', () => {
    expect(shortVenueName('Kahve Durağı')).toBe('Kahve Durağı');
  });
});
