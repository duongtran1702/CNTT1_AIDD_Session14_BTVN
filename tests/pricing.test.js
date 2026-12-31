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
});
