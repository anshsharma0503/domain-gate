import assert from 'node:assert/strict';
import test from 'node:test';
import { DOMAIN_ERROR, hasAllowedDomain, isVerifiedMember } from '../utils/domainValidator.js';
import { CANCELLED, callbackParams, readableError } from '../utils/oauth.js';

test('only complete addresses at the exact domain qualify, ignoring case', () => {
  for (const email of ['a@hbplus.fit', 'A+work@HBPLUS.FIT']) assert.ok(hasAllowedDomain(email));
  for (const email of [null, '', '@hbplus.fit', 'a@x.hbplus.fit', 'a@gmail.com', 'a@hbplus.fit.example',
    'a@@hbplus.fit', 'a @hbplus.fit', 'a@hbplus.fit\n']) assert.equal(hasAllowedDomain(email), false);
});

test('a confirmed account needs a matching verified Google identity', () => {
  const identity = { provider: 'google', identity_data: { email: 'A@HBPLUS.FIT', email_verified: true } };
  const user = { email: 'a@hbplus.fit', email_confirmed_at: '2026-01-01', identities: [identity] };
  assert.ok(isVerifiedMember(user));
  for (const fields of [
    { email_confirmed_at: null }, { email: 'b@hbplus.fit' }, { identities: [] },
    { identities: [{ ...identity, provider: 'email' }] },
    { identities: [{ ...identity, identity_data: { ...identity.identity_data, email_verified: false } }] },
  ]) assert.equal(isVerifiedMember({ ...user, ...fields }), false);
});

test('web and native callbacks accept codes and query or fragment errors', () => {
  assert.equal(callbackParams('domaingate://auth/callback?code=abc').code, 'abc');
  for (const separator of ['?', '#']) {
    const params = callbackParams('https://example.org/auth/callback' + separator +
      new URLSearchParams({ error: 'access_denied', error_description: DOMAIN_ERROR }));
    assert.equal(readableError(new Error(params.error + ' ' + params.description)), DOMAIN_ERROR);
  }
});

test('cancelled, offline and unrecognized errors have safe user messages', () => {
  assert.equal(readableError(new Error('access_denied')), CANCELLED);
  assert.match(readableError(new Error('Failed to fetch')), /internet connection/);
  assert.match(readableError(new Error('internal provider detail')), /Sign-in could not be completed/);
});
