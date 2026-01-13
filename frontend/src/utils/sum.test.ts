import { sum } from './sum';

describe('sum (frontend)', () => {
  it('adds two numbers', () => {
    expect(sum(2, 3)).toBe(5);
  });
});
