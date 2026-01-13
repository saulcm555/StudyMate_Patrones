import { sum } from './sum';

describe('sum (backend)', () => {
  it('adds two numbers', () => {
    expect(sum(10, 5)).toBe(15);
  });
});
