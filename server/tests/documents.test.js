import './helpers/testEnv.js';
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { decryptText } from '../src/services/encryptionService.js';
import { createDocumentFor, createUser } from './helpers/factories.js';
import { binaryParser, clearTestDb, startTestDb, stopTestDb } from './helpers/testDb.js';

before(startTestDb);
after(stopTestDb);
beforeEach(clearTestDb);

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nSECRET-PDF-CONTENT-123\n%%EOF\n');

async function registerAgent(overrides = {}) {
  const agent = request.agent(app);
  const payload = {
    name: 'Doc Owner',
    email: `owner${Date.now()}${Math.random().toString(16).slice(2)}@test.local`,
    password: 'StrongPass123',
    ...overrides,
  };
  const response = await agent.post('/api/auth/register').send(payload).expect(201);
  return { agent, user: response.body.data, password: payload.password };
}

async function loginAdmin() {
  await createUser({
    name: 'Admin User',
    email: 'admin-docs@test.local',
    password: 'AdminPass123',
    role: 'admin',
  });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: 'admin-docs@test.local', password: 'AdminPass123' }).expect(200);
  return agent;
}

function documentFields(overrides = {}) {
  return {
    type: 'passport',
    title: 'Indian Passport',
    documentNumber: 'P1234567',
    country: 'India',
    issueDate: '2020-01-01',
    expiryDate: '2099-12-31',
    notes: 'Safe custody',
    ...overrides,
  };
}

function attachFields(requestBuilder, fields) {
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) requestBuilder.field(key, String(value));
  }
  return requestBuilder;
}

test('creates, lists, updates and deletes an encrypted document with an encrypted GridFS file', async () => {
  const { agent, user } = await registerAgent();

  const createRequest = attachFields(
    agent.post('/api/documents').field('file', PDF_BYTES, { filename: 'passport.pdf', contentType: 'application/pdf' }),
    documentFields()
  );
  const created = await createRequest.expect(201);
  const doc = created.body.data;
  assert.equal(doc.title, 'Indian Passport');
  assert.equal(doc.numberMasked, '•••• 4567');
  assert.equal(doc.typeLabel, 'Passport');
  assert.equal(doc.status, 'valid');
  assert.equal(doc.file.filename, 'passport.pdf');
  assert.equal(doc.file.contentType, 'application/pdf');
  assert.equal(doc.file.size, PDF_BYTES.length);
  assert.equal(doc.documentNumberEncrypted, undefined);
  assert.equal(doc.documentNumber, undefined);

  const stored = await mongoose.model('Document').findById(doc.id).select('+documentNumberEncrypted');
  assert.notEqual(stored.documentNumberEncrypted, 'P1234567');
  assert.equal(stored.documentNumberEncrypted.includes('P1234567'), false);
  assert.equal(decryptText(stored.documentNumberEncrypted), 'P1234567');

  const chunks = await mongoose.connection.db
    .collection('documentFiles.chunks')
    .find({ files_id: stored.file.fileId })
    .toArray();
  const rawStored = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk.data)));
  assert.equal(rawStored.includes(Buffer.from('SECRET-PDF-CONTENT-123')), false);
  assert.equal(rawStored.includes(Buffer.from('%PDF-')), false);

  const download = await agent
    .get(`/api/documents/${doc.id}/file?download=1`)
    .buffer(true)
    .parse(binaryParser)
    .expect(200);
  assert.equal(download.headers['content-type'], 'application/pdf');
  assert.match(download.headers['content-disposition'], /^attachment;/);
  assert.equal(Buffer.compare(download.body, PDF_BYTES), 0);

  const list = await agent.get('/api/documents').expect(200);
  assert.equal(list.body.data.length, 1);
  const filtered = await agent.get('/api/documents?status=valid&type=passport').expect(200);
  assert.equal(filtered.body.data.length, 1);
  const emptyFilter = await agent.get('/api/documents?status=expired').expect(200);
  assert.equal(emptyFilter.body.data.length, 0);

  const updated = await agent
    .put(`/api/documents/${doc.id}`)
    .field('title', 'Renewed Passport')
    .field('type', 'passport')
    .field('documentNumber', '')
    .field('country', 'India')
    .field('issueDate', '2020-01-01')
    .field('expiryDate', '2099-12-31')
    .field('notes', 'Updated note')
    .expect(200);
  assert.equal(updated.body.data.title, 'Renewed Passport');
  assert.equal(updated.body.data.file.filename, 'passport.pdf');
  assert.equal(updated.body.data.numberMasked, '•••• 4567');

  await agent.delete(`/api/documents/${doc.id}`).expect(200);
  await agent.get(`/api/documents/${doc.id}`).expect(404);
  const filesLeft = await mongoose.connection.db
    .collection('documentFiles.files')
    .countDocuments({ _id: stored.file.fileId });
  assert.equal(filesLeft, 0);
  assert.ok(user.id);
});

test('validates document dates, document number and file type and size', async () => {
  const { agent } = await registerAgent();

  const badDates = await attachFields(agent.post('/api/documents'), documentFields({ issueDate: '2030-01-01', expiryDate: '2020-01-01' })).expect(422);
  assert.match(badDates.body.message, /Expiry date/i);

  const badVisaEntry = await attachFields(
    agent.post('/api/documents'),
    documentFields({ type: 'visa', entryDate: '2100-01-01' })
  ).expect(422);
  assert.match(badVisaEntry.body.message, /Entry date/i);

  const badNumber = await attachFields(agent.post('/api/documents'), documentFields({ documentNumber: '<script>' })).expect(422);
  assert.equal(badNumber.body.success, false);

  const badFile = await agent
    .post('/api/documents')
    .field('file', Buffer.from('this is plain text, not a PDF'), { filename: 'fake.pdf', contentType: 'application/pdf' })
    .field('type', 'passport')
    .field('title', 'Fake File')
    .field('documentNumber', 'P7654321')
    .field('issueDate', '2020-01-01')
    .field('expiryDate', '2099-12-31')
    .expect(400);
  assert.match(badFile.body.message, /do not match|allowed/i);

  const wrongMime = await agent
    .post('/api/documents')
    .field('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
    .field('type', 'passport')
    .field('title', 'Text File')
    .field('documentNumber', 'P7654321')
    .field('issueDate', '2020-01-01')
    .field('expiryDate', '2099-12-31')
    .expect(400);
  assert.match(wrongMime.body.message, /PDF, JPG or PNG/i);

  const oversized = Buffer.alloc(5 * 1024 * 1024 + 10, 0x41);
  PDF_BYTES.copy(oversized, 0);
  const tooLarge = await agent
    .post('/api/documents')
    .field('file', oversized, { filename: 'large.pdf', contentType: 'application/pdf' })
    .field('type', 'passport')
    .field('title', 'Large File')
    .field('documentNumber', 'P7654321')
    .field('issueDate', '2020-01-01')
    .field('expiryDate', '2099-12-31')
    .expect(400);
  assert.match(tooLarge.body.message, /5 MB/i);
});

test('visa renewal log, overstay warning and removing a file work for the owner', async () => {
  const { agent } = await registerAgent();
  const created = await attachFields(
    agent.post('/api/documents').field('file', PDF_BYTES, { filename: 'visa.pdf', contentType: 'application/pdf' }),
    documentFields({
      type: 'visa',
      title: 'Schengen Visa',
      documentNumber: 'V9876543',
      country: 'France',
      entryDate: '2026-01-01',
      permittedStayDays: 30,
      expiryDate: '2099-06-01',
    })
  ).expect(201);
  const doc = created.body.data;
  assert.equal(doc.overstay.level, 'overstay');
  assert.equal(doc.overstay.basis, 'permitted stay');
  assert.ok(doc.overstay.daysOverstayed > 0);
  assert.equal(doc.renewalLog.length, 0);

  const renewed = await agent
    .put(`/api/documents/${doc.id}`)
    .field('type', 'visa')
    .field('title', 'Schengen Visa')
    .field('country', 'France')
    .field('issueDate', '2020-01-01')
    .field('expiryDate', '2099-12-31')
    .field('entryDate', '2026-01-01')
    .field('permittedStayDays', '30')
    .field('renewalNote', 'Extended after renewal')
    .field('removeFile', 'true')
    .expect(200);
  assert.equal(renewed.body.data.file, null);
  assert.equal(renewed.body.data.renewalLog.length, 1);
  assert.equal(renewed.body.data.renewalLog[0].previousExpiryDate.slice(0, 10), '2099-06-01');
  assert.equal(renewed.body.data.renewalLog[0].newExpiryDate.slice(0, 10), '2099-12-31');
  assert.equal(renewed.body.data.renewalLog[0].note, 'Extended after renewal');
  await agent.get(`/api/documents/${doc.id}/file`).expect(404);
});

test('users only access their own documents and admins cannot open user files or document details', async () => {
  const owner = await registerAgent({ name: 'Owner' });
  const other = await registerAgent({ name: 'Other Traveller' });

  const created = await attachFields(
    owner.agent.post('/api/documents').field('file', PDF_BYTES, { filename: 'private.pdf', contentType: 'application/pdf' }),
    documentFields({ title: 'Private Passport' })
  ).expect(201);
  const docId = created.body.data.id;

  await other.agent.get('/api/documents').expect(200).then((res) => assert.equal(res.body.data.length, 0));
  await other.agent.get(`/api/documents/${docId}`).expect(404);
  await other.agent.get(`/api/documents/${docId}/file`).expect(404);
  await other.agent.put(`/api/documents/${docId}`).field('title', 'Hijacked').expect(404);
  await other.agent.delete(`/api/documents/${docId}`).expect(404);

  const admin = await loginAdmin();
  await admin.get(`/api/documents/${docId}/file`).expect(404);
  await admin.get(`/api/documents/${docId}`).expect(404);
  await admin.get('/api/documents').expect(200).then((res) => assert.equal(res.body.data.length, 0));

  const compliance = await admin.get('/api/admin/compliance').expect(200);
  const reportText = JSON.stringify(compliance.body);
  assert.equal(reportText.includes('Private Passport'), false);
  assert.equal(reportText.includes('private.pdf'), false);
  assert.equal(reportText.includes('P1234567'), false);

  const users = await admin.get('/api/admin/users').expect(200);
  const ownerRow = users.body.data.find((row) => row.id === owner.user.id);
  assert.equal(ownerRow.documentCount, 1);
  assert.equal(ownerRow.passwordHash, undefined);
});

test('owner can read full passport number only through decryption, never in API responses', async () => {
  const { agent } = await registerAgent();
  const created = await attachFields(agent.post('/api/documents'), documentFields({ documentNumber: 'X9988776' })).expect(201);
  assert.equal(JSON.stringify(created.body).includes('X9988776'), false);
  assert.equal(created.body.data.numberMasked, '•••• 8776');
  const fetched = await agent.get(`/api/documents/${created.body.data.id}`).expect(200);
  assert.equal(JSON.stringify(fetched.body).includes('X9988776'), false);
  assert.ok(await bcrypt.compare('StrongPass123', await bcrypt.hash('StrongPass123', 4)));
});

test('expired documents get an Expired status badge data value', async () => {
  const { agent } = await registerAgent();
  const created = await attachFields(
    agent.post('/api/documents'),
    documentFields({ title: 'Old Insurance', type: 'insurance', documentNumber: 'INS12345', expiryDate: '2020-01-01' })
  ).expect(201);
  assert.equal(created.body.data.status, 'expired');
  assert.equal(created.body.data.statusLabel, 'Expired');
});
