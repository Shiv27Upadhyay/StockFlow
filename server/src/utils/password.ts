import crypto from 'node:crypto';

const KEY_LENGTH = 64;
const HASH_PREFIX = 'scrypt';

// Precomputed dummy salt/hash used for constant-time rejection when a user does not exist.
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = crypto.scryptSync('stockflow-timing-dummy', DUMMY_SALT, KEY_LENGTH).toString('hex');

/**
 * Hashes a plaintext password using Node's built-in scrypt with a random 16-byte salt.
 * Output format matches scripts/seed/seed.ts: `scrypt$<saltHex>$<hashHex>`.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${HASH_PREFIX}$${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$<saltHex>$<hashHex>` hash
 * using constant-time comparison.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
    return false;
  }

  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) {
    return false;
  }

  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length === 0) {
    return false;
  }

  const derived = crypto.scryptSync(password, saltHex, expected.length);
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

/**
 * Performs a dummy scrypt computation to reduce timing differences when an email is unknown.
 */
export function verifyDummyPassword(password: string): void {
  const expected = Buffer.from(DUMMY_HASH, 'hex');
  const derived = crypto.scryptSync(password, DUMMY_SALT, expected.length);
  crypto.timingSafeEqual(derived, expected);
}
