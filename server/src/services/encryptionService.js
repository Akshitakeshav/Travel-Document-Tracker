import crypto from 'node:crypto';
import env from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

function getKey() {
  const key = Buffer.from(env.encryptionKey, 'hex');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes.');
  }
  return key;
}

/** Encrypt bytes with AES-256-GCM. Output layout: [12-byte IV][16-byte tag][ciphertext]. */
export function encryptBuffer(plainInput) {
  const plain = Buffer.isBuffer(plainInput) ? plainInput : Buffer.from(plainInput);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv, { authTagLength: AUTH_TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, ciphertext]);
}

export function decryptBuffer(payload) {
  if (!Buffer.isBuffer(payload) || payload.length < IV_BYTES + AUTH_TAG_BYTES) {
    throw new Error('Encrypted payload is invalid.');
  }
  const iv = payload.subarray(0, IV_BYTES);
  const authTag = payload.subarray(IV_BYTES, IV_BYTES + AUTH_TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES + AUTH_TAG_BYTES);

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv, { authTagLength: AUTH_TAG_BYTES });
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptText(text) {
  return encryptBuffer(Buffer.from(String(text), 'utf8')).toString('base64');
}

export function decryptText(encoded) {
  return decryptBuffer(Buffer.from(encoded, 'base64')).toString('utf8');
}
