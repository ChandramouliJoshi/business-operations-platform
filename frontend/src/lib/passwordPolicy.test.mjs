import assert from 'node:assert/strict';
import test from 'node:test';

import { isPasswordValid } from './passwordPolicy.ts';

test('accepts a password that meets every requirement', () => {
  assert.equal(isPasswordValid('TestPassword@123'), true);
});

test('rejects each identified weak-password example', () => {
  const weakPasswords = [
    'password',
    'Password',
    'PasswordOnly',
    'Password123',
    'password@123',
    'PASSWORD@123',
    'Password@',
  ];

  for (const password of weakPasswords) {
    assert.equal(isPasswordValid(password), false, password);
  }
});

test('rejects passwords shorter than eight characters even when character classes exist', () => {
  assert.equal(isPasswordValid('Aa1!xyz'), false);
});
