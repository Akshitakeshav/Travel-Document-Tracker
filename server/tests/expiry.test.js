import './helpers/testEnv.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { getExpiryInfo } from '../src/services/expiryService.js';
import { getOverstayWarning } from '../src/services/overstayService.js';

const NOW = new Date('2026-01-15T12:00:00.000Z');
const day = (value) => new Date(`${value}T00:00:00.000Z`);

test('expiry status: today is expired, 1 to 90 days is expiring soon, 91+ is valid', () => {
  assert.deepEqual(getExpiryInfo(day('2026-01-15'), NOW), { daysUntilExpiry: 0, status: 'expired' });
  assert.deepEqual(getExpiryInfo(day('2026-01-14'), NOW), { daysUntilExpiry: -1, status: 'expired' });
  assert.deepEqual(getExpiryInfo(day('2026-01-16'), NOW), { daysUntilExpiry: 1, status: 'expiring_soon' });
  assert.deepEqual(getExpiryInfo(day('2026-04-15'), NOW), { daysUntilExpiry: 90, status: 'expiring_soon' });
  assert.deepEqual(getExpiryInfo(day('2026-04-16'), NOW), { daysUntilExpiry: 91, status: 'valid' });
});

test('overstay uses permitted stay when it ends before visa expiry', () => {
  const visa = {
    type: 'visa',
    entryDate: day('2026-01-01'),
    permittedStayDays: 30,
    expiryDate: day('2026-06-01'),
  };

  assert.equal(getOverstayWarning(visa, day('2026-01-15')), null);

  const atRisk = getOverstayWarning(visa, day('2026-01-25'));
  assert.equal(atRisk.level, 'at_risk');
  assert.equal(atRisk.allowedUntil, '2026-01-30');
  assert.equal(atRisk.daysRemaining, 5);
  assert.equal(atRisk.basis, 'permitted stay');

  const overstay = getOverstayWarning(visa, day('2026-01-31'));
  assert.equal(overstay.level, 'overstay');
  assert.equal(overstay.daysOverstayed, 1);
  assert.equal(overstay.allowedUntil, '2026-01-30');
  assert.equal(overstay.basis, 'permitted stay');
});

test('overstay uses visa expiry when it ends before the permitted stay', () => {
  const visa = {
    type: 'visa',
    entryDate: day('2026-01-01'),
    permittedStayDays: 90,
    expiryDate: day('2026-01-20'),
  };

  const overstay = getOverstayWarning(visa, day('2026-01-21'));
  assert.equal(overstay.level, 'overstay');
  assert.equal(overstay.daysOverstayed, 1);
  assert.equal(overstay.allowedUntil, '2026-01-20');
  assert.equal(overstay.basis, 'visa expiry');
});

test('entry day counts as day 1 and tied limits name both rules', () => {
  const visa = {
    type: 'visa',
    entryDate: day('2026-01-01'),
    permittedStayDays: 10,
    expiryDate: day('2026-01-10'),
  };

  const lastDay = getOverstayWarning(visa, day('2026-01-10'));
  assert.equal(lastDay.level, 'at_risk');
  assert.equal(lastDay.daysRemaining, 0);
  assert.equal(lastDay.allowedUntil, '2026-01-10');
  assert.equal(lastDay.basis, 'permitted stay and visa expiry');
  assert.match(lastDay.message, /ends today/);

  const nextDay = getOverstayWarning(visa, day('2026-01-11'));
  assert.equal(nextDay.level, 'overstay');
  assert.equal(nextDay.daysOverstayed, 1);
  assert.equal(nextDay.basis, 'permitted stay and visa expiry');
});

test('without permitted stay days the visa expiry is the only limit', () => {
  const visa = {
    type: 'visa',
    entryDate: day('2026-01-01'),
    permittedStayDays: null,
    expiryDate: day('2026-02-01'),
  };
  const warning = getOverstayWarning(visa, day('2026-02-02'));
  assert.equal(warning.level, 'overstay');
  assert.equal(warning.allowedUntil, '2026-02-01');
  assert.equal(warning.daysOverstayed, 1);
});

test('no warning for future entry, missing entry date, or non-visa records', () => {
  const base = {
    type: 'visa',
    entryDate: day('2026-02-01'),
    permittedStayDays: 5,
    expiryDate: day('2026-03-01'),
  };
  assert.equal(getOverstayWarning(base, day('2026-01-15')), null);
  assert.equal(getOverstayWarning({ ...base, entryDate: null }, day('2026-01-15')), null);
  assert.equal(getOverstayWarning({ ...base, type: 'passport' }, day('2026-03-15')), null);
});
