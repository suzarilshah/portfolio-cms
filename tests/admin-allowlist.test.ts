import { it, describe, expect, test } from 'vitest';
import {
  OWNER_EMAIL,
  OWNER_USER_ID,
  isAdminEmail,
  isAdminUser,
  parseAdminEmails,
  parseAdminUserIds,
} from '@/lib/security/admin';

describe('parseAdminEmails', () => {
  test('falls back to the owner email when the variable is unset', () => {
    expect(parseAdminEmails(undefined)).toEqual([OWNER_EMAIL]);
  });

  test('falls back to the owner email when the variable is blank', () => {
    expect(parseAdminEmails('   ')).toEqual([OWNER_EMAIL]);
  });

  test('splits a comma-separated list, trimming and lowercasing each entry', () => {
    expect(parseAdminEmails(' First@Example.com , second@example.com ')).toEqual([
      'first@example.com',
      'second@example.com',
    ]);
  });

  test('drops empty entries left by trailing or doubled commas', () => {
    expect(parseAdminEmails('a@example.com,,b@example.com,')).toEqual([
      'a@example.com',
      'b@example.com',
    ]);
  });
});

describe('isAdminEmail', () => {
  const allowlist = 'owner@example.com,second@example.com';

  test('accepts an address on the allowlist', () => {
    expect(isAdminEmail('owner@example.com', allowlist)).toBe(true);
  });

  test('accepts regardless of case', () => {
    expect(isAdminEmail('Owner@Example.COM', allowlist)).toBe(true);
  });

  test('rejects an address that is not on the allowlist', () => {
    expect(isAdminEmail('attacker@example.com', allowlist)).toBe(false);
  });

  test('rejects an address that merely contains an allowlisted one', () => {
    expect(isAdminEmail('owner@example.com.evil.test', allowlist)).toBe(false);
  });

  test('rejects a null email', () => {
    expect(isAdminEmail(null, allowlist)).toBe(false);
  });

  test('rejects an undefined email', () => {
    expect(isAdminEmail(undefined, allowlist)).toBe(false);
  });

  test('rejects an empty email', () => {
    expect(isAdminEmail('', allowlist)).toBe(false);
  });
});

describe('isAdminUser', () => {
  const env = { ADMIN_EMAILS: 'owner@example.com', ADMIN_USER_IDS: 'owner-id' };

  it('accepts the pinned account, verified or not', () => {
    expect(isAdminUser({ id: 'owner-id', primaryEmail: 'owner@example.com', primaryEmailVerified: false }, env)).toBe(true);
    expect(isAdminUser({ id: 'owner-id', primaryEmail: null }, env)).toBe(true);
  });

  // Stack Auth lets anyone sign up, and an address is unique only as a sign-in
  // method. A second account that shows the owner's address must not be admin.
  it('refuses another account that shows a listed address without proof', () => {
    for (const primaryEmailVerified of [false, null, undefined]) {
      expect(isAdminUser({ id: 'attacker-id', primaryEmail: 'owner@example.com', primaryEmailVerified }, env)).toBe(false);
    }
  });

  it('accepts a listed address only when Stack Auth verified it', () => {
    expect(isAdminUser({ id: 'second-id', primaryEmail: 'Owner@Example.com', primaryEmailVerified: true }, env)).toBe(true);
    expect(isAdminUser({ id: 'second-id', primaryEmail: 'other@example.com', primaryEmailVerified: true }, env)).toBe(false);
  });

  it('refuses a missing user and an empty id', () => {
    expect(isAdminUser(null, env)).toBe(false);
    expect(isAdminUser(undefined, env)).toBe(false);
    expect(isAdminUser({ id: '', primaryEmail: null }, { ...env, ADMIN_USER_IDS: ' , ' })).toBe(false);
  });

  it('falls back to the one known owner account when nothing is configured', () => {
    expect(parseAdminUserIds(undefined)).toEqual([OWNER_USER_ID]);
    expect(isAdminUser({ id: OWNER_USER_ID, primaryEmail: null }, {})).toBe(true);
    expect(isAdminUser({ id: 'someone-else', primaryEmail: OWNER_EMAIL, primaryEmailVerified: false }, {})).toBe(false);
  });

  it('drops the built-in owner id when ADMIN_USER_IDS names other accounts', () => {
    expect(isAdminUser({ id: OWNER_USER_ID, primaryEmail: null }, { ADMIN_USER_IDS: 'new-owner' })).toBe(false);
    expect(isAdminUser({ id: 'new-owner', primaryEmail: null }, { ADMIN_USER_IDS: 'new-owner' })).toBe(true);
  });
});
