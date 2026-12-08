import test from 'node:test';
import assert from 'node:assert/strict';
import { formatINR, formatKm } from '../utils.ts';

test('formatINR formats Indian currency grouping correctly', () => {
  assert.equal(formatINR(585000), '₹5,85,000');
  assert.equal(formatINR(1490000), '₹14,90,000');
  assert.equal(formatINR(10000000), '₹1,00,00,000');
  assert.equal(formatINR(500), '₹500');
  assert.equal(formatINR(1250), '₹1,250');
  assert.equal(formatINR(-585000), '-₹5,85,000');
});

test('formatKm formats odometer readings with Indian digit grouping', () => {
  assert.equal(formatKm(42500), '42,500 km');
  assert.equal(formatKm(125000), '1,25,000 km');
  assert.equal(formatKm(850), '850 km');
});
