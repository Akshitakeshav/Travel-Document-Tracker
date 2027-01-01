import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import { sanitizeFilename } from '../utils/filename.js';
import { decryptBuffer, encryptBuffer } from './encryptionService.js';

const { GridFSBucket, ObjectId } = mongoose.mongo;
const BUCKET_NAME = 'documentFiles';

function getBucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not ready.');
  return new GridFSBucket(db, { bucketName: BUCKET_NAME });
}

function toObjectId(value) {
  if (value instanceof ObjectId) return value;
  if (!ObjectId.isValid(String(value))) throw new ApiError(404, 'Stored file was not found.');
  return new ObjectId(String(value));
}

/**
 * Encrypt the uploaded bytes with AES-256-GCM before saving them in GridFS.
 * Returns the metadata that is safe to keep on the Document record.
 */
export async function uploadEncryptedFile({ buffer, originalName, contentType, userId, documentId }) {
  const encrypted = encryptBuffer(buffer);
  const safeName = sanitizeFilename(originalName);
  const storedName = `${documentId}-${Date.now()}-${safeName}`;
  const bucket = getBucket();

  return new Promise((resolve, reject) => {
    const stream = bucket.openUploadStream(storedName, {
      metadata: {
        userId: String(userId),
        documentId: String(documentId),
        originalName: safeName,
        contentType,
        encrypted: true,
      },
    });
    stream.on('error', reject);
    stream.on('finish', () => {
      resolve({
        fileId: stream.id,
        filename: safeName,
        contentType,
        size: buffer.length,
      });
    });
    stream.end(encrypted);
  });
}

/** Read ciphertext from GridFS and decrypt it in memory. */
export async function downloadEncryptedFile(fileId) {
  const bucket = getBucket();
  const id = toObjectId(fileId);
  const chunks = [];

  try {
    const stream = bucket.openDownloadStream(id);
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
  } catch (error) {
    if (/FileNotFound/i.test(error?.message || '')) {
      throw new ApiError(404, 'The stored file could not be found.');
    }
    throw error;
  }

  try {
    return decryptBuffer(Buffer.concat(chunks));
  } catch {
    throw new ApiError(500, 'The stored file could not be decrypted.');
  }
}

export async function deleteEncryptedFile(fileId) {
  if (!fileId) return;
  const bucket = getBucket();
  try {
    await bucket.delete(toObjectId(fileId));
  } catch (error) {
    if (/FileNotFound/i.test(error?.message || '')) return;
    throw error;
  }
}
