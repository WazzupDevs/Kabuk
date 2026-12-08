import { describe, expect, it } from 'vitest';

import { colorAndOpacity } from './contrast';

describe('colorAndOpacity', () => {
  it('takes the colour and its opacity apart', () => {
    expect(colorAndOpacity('rgba(3, 27, 11, 0.42)')).toEqual({
      color: 'rgb(3, 27, 11)',
      opacity: 0.42,
    });
    expect(colorAndOpacity('rgb(0, 0, 0)')).toEqual({ color: 'rgb(0, 0, 0)', opacity: 1 });
  });
});
