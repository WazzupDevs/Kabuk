import { describe, expect, it } from 'vitest';

import { GENDERS } from './gender.ts';

describe('GENDERS', () => {
  it('holds the three sign-up answers', () => {
    expect(GENDERS).toEqual(['female', 'male', 'unspecified']);
  });
});
