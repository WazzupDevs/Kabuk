import { describe, expect, it } from 'vitest';

import { codeIn } from './smsText';

describe('codeIn', () => {
  it('finds the code in the message the server sends', () => {
    expect(codeIn('skall kodun: 123456. Kimseyle paylasma. FA+9qCX9VSu', 6)).toBe('123456');
  });

  it('takes only a run of exactly that many digits', () => {
    expect(codeIn('1234567 sonra 654321', 6)).toBe('654321');
    expect(codeIn('12345', 6)).toBeNull();
    expect(codeIn('kod yok', 6)).toBeNull();
  });
});
