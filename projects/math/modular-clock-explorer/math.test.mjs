import test from 'node:test';
import assert from 'node:assert/strict';
import { mod, orbit } from './math.mjs';

test('mod wraps positive and negative values', () => {
  assert.equal(mod(14, 12), 2);
  assert.equal(mod(-1, 12), 11);
  assert.equal(mod(-12, 12), 0);
});

test('orbit stops when it returns to the start', () => {
  assert.deepEqual(orbit(0, 4, 12), [0, 4, 8]);
  assert.deepEqual(orbit(1, -3, 12), [1, 10, 7, 4]);
  assert.deepEqual(orbit(5, 0, 12), [5]);
  assert.deepEqual(orbit(0, 5, 6), [0, 5, 4, 3, 2, 1]);
});

test('invalid arguments are rejected', () => {
  assert.throws(() => mod(1, 1), RangeError);
  assert.throws(() => mod(1.5, 12), RangeError);
  assert.throws(() => orbit(0, Infinity, 12), RangeError);
});
