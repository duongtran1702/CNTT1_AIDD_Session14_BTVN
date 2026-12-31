import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {calculateOrderTotal} from '../src/pricing.js';

describe('calculateOrderTotal', () => {
  it('calculates regular and discounted totals accurately', () => {
    assert.equal(calculateOrderTotal('wash', 3, false), 45000);
    assert.equal(calculateOrderTotal('wash_dry', 5, false), 90000);
    assert.equal(calculateOrderTotal('wash_iron', 2, false), 60000);
  });

  it('adds 30% express surcharge after discount when express is true', () => {
    assert.equal(calculateOrderTotal('wash_dry', 3, true), 78000);
    assert.equal(calculateOrderTotal('wash_dry', 5, true), 117000);
    assert.equal(calculateOrderTotal('wash', 5, true), 87750);
  });

  it('returns 0 for non-finite, non-positive weight, or unknown service', () => {
    assert.equal(calculateOrderTotal('wash', 0, false), 0);
    assert.equal(calculateOrderTotal('wash', -3, true), 0);
    assert.equal(calculateOrderTotal('wash', Number.NaN, false), 0);
    assert.equal(calculateOrderTotal('wash', Infinity, true), 0);
    assert.equal(calculateOrderTotal('unknown', 5, false), 0);
    assert.equal(calculateOrderTotal('wash_dry', 4.9, false), 98000);
  });
});
