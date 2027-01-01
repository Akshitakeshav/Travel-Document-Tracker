import './helpers/testEnv.js';
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../src/app.js';
import env from '../src/config/env.js';
import User from '../src/models/User.js';
import { addCalendarDays, toISODate, todayFor } from '../src/utils/dates.js';
import { createUser, uniqueEmail } from './helpers/factories.js';
import { binaryParser, clearTestDb, startTestDb, stopTestDb } from './helpers/testDb.js';

before(startTestDb);
after(stopTestDb);
beforeEach(clearTestDb);

async function registerAgent(name = 'Workflow Traveller') {
  const agent = request.agent(app);
  const email = uniqueEmail('flow');
  const response = await agent
    .post('/api/auth/register')
    .send({ name, email, password: 'StrongPass123' })
    .expect(201);
  return { agent, user: response.body.data };
}

async function loginAdmin(name = 'Admin Workflow') {
  const email = uniqueEmail('admin');
  const { user } = await createUser({
    name,
    email,
    password: 'AdminPass123',
    role: 'admin',
  });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: user.email, password: 'AdminPass123' }).expect(200);
  return { agent, user: { ...user, id: String(user._id), email, name } };
}

function documentRequest(agent, method, url, fields) {
  let builder = agent[method](url);
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) builder = builder.field(key, String(value));
  }
  return builder;
}

test('trips, country visits, visa usage and renewal logs stay in the owner folder', async () => {
  const { agent } = await registerAgent('Trip Traveller');

  const visaResponse = await documentRequest(agent, 'post', '/api/documents', {
    type: 'visa',
    title: 'Japan Visa',
    documentNumber: 'V1234567',
    country: 'Japan',
    issueDate: '2026-01-01',
    expiryDate: '2027-01-01',
    entryDate: '2026-12-01',
    permittedStayDays: 30,
  }).expect(201);
  const visaId = visaResponse.body.data.id;

  const japanTrip = await agent
    .post('/api/trips')
    .send({
      destinationCountry: 'Japan',
      city: 'Tokyo',
      entryDate: '2026-12-01',
      exitDate: '2026-12-10',
      purpose: 'tourism',
      visaDocument: visaId,
      notes: 'Winter trip',
    })
    .expect(201);
  await agent
    .post('/api/trips')
    .send({ destinationCountry: 'Japan', city: 'Osaka', entryDate: '2025-03-01', exitDate: '2025-03-10' })
    .expect(201);
  await agent
    .post('/api/trips')
    .send({ destinationCountry: 'France', entryDate: '2026-11-01', purpose: 'business' })
    .expect(201);

  await agent
    .post('/api/trips')
    .send({ destinationCountry: 'Testland', entryDate: '2026-02-01', exitDate: '2026-01-31' })
    .expect(422);

  const other = await registerAgent('Other Visa Owner');
  const otherVisa = await documentRequest(other.agent, 'post', '/api/documents', {
    type: 'visa',
    title: 'Other Visa',
    documentNumber: 'V7654321',
    issueDate: '2026-01-01',
    expiryDate: '2027-01-01',
  }).expect(201);
  await agent
    .post('/api/trips')
    .send({ destinationCountry: 'Spain', entryDate: '2026-05-01', visaDocument: otherVisa.body.data.id })
    .expect(422);

  const overview = await agent.get('/api/trips').expect(200);
  assert.equal(overview.body.data.trips.length, 3);
  const japan = overview.body.data.countries.find((item) => item.country === 'Japan');
  assert.equal(japan.visits, 2);
  assert.equal(overview.body.data.countries[0].country, 'Japan');
  assert.equal(overview.body.data.visaUsage.length, 1);
  assert.equal(overview.body.data.visaUsage[0].visa.title, 'Japan Visa');
  assert.equal(overview.body.data.renewalLogs.length, 0);
  assert.equal(overview.body.data.visaOptions.length, 1);
  assert.match(overview.body.data.trips[0].entryDate, /^2026-12-01/);

  const renewed = await documentRequest(agent, 'put', `/api/documents/${visaId}`, {
    type: 'visa',
    title: 'Japan Visa',
    country: 'Japan',
    issueDate: '2026-01-01',
    expiryDate: '2027-06-30',
    entryDate: '2026-12-01',
    permittedStayDays: 30,
    renewalNote: 'Extended after renewal',
  }).expect(200);
  assert.equal(renewed.body.data.renewalLog.length, 1);

  const afterRenewal = await agent.get('/api/trips').expect(200);
  assert.equal(afterRenewal.body.data.renewalLogs.length, 1);
  const [renewal] = afterRenewal.body.data.renewalLogs;
  assert.equal(renewal.visaTitle, 'Japan Visa');
  assert.match(renewal.previousExpiryDate, /^2027-01-01/);
  assert.match(renewal.newExpiryDate, /^2027-06-30/);
  assert.equal(renewal.note, 'Extended after renewal');

  const oldTrip = afterRenewal.body.data.trips.find((trip) => String(trip.entryDate).startsWith('2025-03-01'));
  await agent.delete(`/api/trips/${oldTrip.id}`).expect(200);
  const afterDelete = await agent.get('/api/trips').expect(200);
  assert.equal(afterDelete.body.data.trips.length, 2);
  assert.equal(afterDelete.body.data.countries.find((item) => item.country === 'Japan').visits, 1);

  await agent.delete(`/api/documents/${visaId}`).expect(200);
  const afterVisaDelete = await agent.get('/api/trips').expect(200);
  assert.equal(afterVisaDelete.body.data.visaUsage.length, 0);
  const linkedTrip = afterVisaDelete.body.data.trips.find((trip) => trip.id === japanTrip.body.data.id);
  assert.equal(linkedTrip.visa, null);
});

test('admin enters destination requirements and users get a checklist PDF with only saved data', async () => {
  const traveller = await registerAgent('Checklist Traveller');
  const { agent: admin } = await loginAdmin();

  const initial = await traveller.agent.get('/api/destinations').expect(200);
  assert.deepEqual(initial.body.data, []);

  await traveller.agent
    .post('/api/admin/destinations')
    .send({ country: 'Japan', items: [{ label: 'Test item', required: true }] })
    .expect(403);

  const created = await admin
    .post('/api/admin/destinations')
    .send({
      country: 'Japan',
      notes: 'Source: official embassy list supplied by the administrator.',
      items: [
        { label: 'Passport valid for the trip', details: 'Bring the original passport.', required: true },
        { label: 'Recent passport photos', details: 'Two copies.', required: false },
      ],
    })
    .expect(201);
  const destinationId = created.body.data.id;
  assert.equal(created.body.data.country, 'Japan');
  assert.equal(created.body.data.items.length, 2);
  assert.equal(created.body.data.updatedBy, 'Admin Workflow');

  await admin
    .post('/api/admin/destinations')
    .send({ country: ' japan ', items: [{ label: 'Duplicate item', required: true }] })
    .expect(409);

  await admin
    .patch(`/api/admin/destinations/${destinationId}`)
    .send({ notes: 'Updated source note from the administrator.' })
    .expect(200);

  const list = await traveller.agent.get('/api/destinations').expect(200);
  assert.equal(list.body.data.length, 1);
  assert.equal(list.body.data[0].itemCount, 2);

  await documentRequest(traveller.agent, 'post', '/api/documents', {
    type: 'visa',
    title: 'Japan Tourist Visa',
    documentNumber: 'JP1234567',
    country: 'Japan',
    issueDate: '2026-01-01',
    expiryDate: '2099-01-01',
  }).expect(201);

  const detail = await traveller.agent.get(`/api/destinations/${destinationId}`).expect(200);
  assert.equal(detail.body.data.destination.items[0].label, 'Passport valid for the trip');
  assert.equal(detail.body.data.myDocuments.length, 1);
  assert.equal(detail.body.data.myDocuments[0].title, 'Japan Tourist Visa');

  const pdf = await traveller.agent
    .get(`/api/destinations/${destinationId}/checklist.pdf`)
    .buffer(true)
    .parse(binaryParser)
    .expect(200);
  assert.match(pdf.headers['content-type'], /^application\/pdf/);
  assert.match(pdf.headers['content-disposition'], /destination-checklist-japan\.pdf/);
  assert.ok(Buffer.isBuffer(pdf.body));
  assert.equal(pdf.body.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.body.length > 800);

  await admin.delete(`/api/admin/destinations/${destinationId}`).expect(200);
  const empty = await traveller.agent.get('/api/destinations').expect(200);
  assert.deepEqual(empty.body.data, []);
});

test('support queries are private to their owner and answered by an admin', async () => {
  const traveller = await registerAgent('Support Traveller');
  const other = await registerAgent('Other Traveller');
  const { agent: admin } = await loginAdmin('Support Admin');

  const created = await traveller.agent
    .post('/api/support')
    .send({
      subject: 'Reminder email not received',
      category: 'reminders',
      message: 'I did not get my last reminder email. Can you check it?',
    })
    .expect(201);
  const queryId = created.body.data.id;
  assert.equal(created.body.data.status, 'open');
  assert.equal(created.body.data.reply, null);

  const otherList = await other.agent.get('/api/support').expect(200);
  assert.equal(otherList.body.data.length, 0);

  const adminList = await admin.get('/api/admin/support?status=open').expect(200);
  assert.equal(adminList.body.data.length, 1);
  assert.equal(adminList.body.data[0].user.email, traveller.user.email);

  await admin
    .patch(`/api/admin/support/${queryId}/reply`)
    .send({ message: '' })
    .expect(422);

  const replied = await admin
    .patch(`/api/admin/support/${queryId}/reply`)
    .send({ message: 'Please check your spam folder and your reminder settings.' })
    .expect(200);
  assert.equal(replied.body.data.status, 'answered');
  assert.equal(replied.body.data.reply.message, 'Please check your spam folder and your reminder settings.');
  assert.equal(replied.body.data.reply.repliedBy.name, 'Support Admin');

  const own = await traveller.agent.get('/api/support').expect(200);
  assert.equal(own.body.data.length, 1);
  assert.equal(own.body.data[0].status, 'answered');
  assert.equal(own.body.data[0].reply.repliedBy.name, 'Support Admin');
});

test('reminder settings, protected cron endpoint, Brevo HTTP delivery, retry and delivery log', async () => {
  const traveller = await registerAgent('Reminder Traveller');
  const { agent: admin } = await loginAdmin('Reminder Admin');

  const defaults = await traveller.agent.get('/api/reminders/settings').expect(200);
  assert.deepEqual(defaults.body.data.offsetsDays, [90, 60, 30]);
  assert.equal(defaults.body.data.emailEnabled, true);

  await traveller.agent
    .put('/api/reminders/settings')
    .send({ offsetsDays: [45, 10, 45], emailEnabled: true })
    .expect(422);

  const saved = await traveller.agent
    .put('/api/reminders/settings')
    .send({ offsetsDays: [45, 10, 30], emailEnabled: true })
    .expect(200);
  assert.deepEqual(saved.body.data.offsetsDays, [45, 30, 10]);

  const expiry = toISODate(addCalendarDays(todayFor(new Date(), 'UTC'), 10));
  await documentRequest(traveller.agent, 'post', '/api/documents', {
    type: 'passport',
    title: 'Reminder Passport',
    documentNumber: 'R1234567',
    country: 'India',
    issueDate: '2020-01-01',
    expiryDate: expiry,
  }).expect(201);

  await request(app).post('/api/cron/reminders').expect(401);
  await request(app).post('/api/cron/reminders').set('x-cron-secret', 'wrong-secret').expect(401);

  // Missing provider key: the run completes, logs a failed delivery, and sends nothing.
  const originalBrevoKey = env.brevoApiKey;
  env.brevoApiKey = '';
  try {
    const failedRun = await request(app)
      .post('/api/cron/reminders')
      .set('x-cron-secret', env.cronSecret)
      .expect(200);
    assert.equal(failedRun.body.data.sent, 0);
    assert.equal(failedRun.body.data.failed, 1);
  } finally {
    env.brevoApiKey = originalBrevoKey;
  }

  const failedLogs = await admin.get('/api/admin/reminders').expect(200);
  assert.equal(failedLogs.body.data.logs.length, 1);
  assert.equal(failedLogs.body.data.logs[0].status, 'failed');
  assert.match(failedLogs.body.data.logs[0].error, /not configured/i);
  assert.equal(failedLogs.body.data.logs[0].document.title, 'Reminder Passport');
  assert.equal(failedLogs.body.data.summary.failed, 1);

  // Stub only the external HTTP call to Brevo. The route, service, database and retry are real.
  const originalFetch = globalThis.fetch;
  let brevoCalls = 0;
  globalThis.fetch = async (url, options) => {
    brevoCalls += 1;
    assert.match(String(url), /api\.brevo\.com\/v3\/smtp\/email/);
    const body = JSON.parse(options.body);
    assert.equal(body.to[0].email, traveller.user.email);
    assert.match(body.subject, /Reminder Passport expires in 10 days/);
    return new Response(JSON.stringify({ messageId: 'brevo-test-42' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const sentRun = await request(app)
      .post('/api/cron/reminders')
      .set('x-cron-secret', env.cronSecret)
      .expect(200);
    assert.equal(sentRun.body.data.sent, 1);
    assert.equal(sentRun.body.data.failed, 0);

    const repeatRun = await request(app)
      .post('/api/cron/reminders')
      .set('x-cron-secret', env.cronSecret)
      .expect(200);
    assert.equal(repeatRun.body.data.sent, 0);
    assert.equal(repeatRun.body.data.remindersClaimed, 0);
    assert.equal(brevoCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }

  const sentLogs = await admin.get('/api/admin/reminders?status=sent').expect(200);
  assert.equal(sentLogs.body.data.logs.length, 1);
  assert.equal(sentLogs.body.data.logs[0].status, 'sent');
  assert.equal(sentLogs.body.data.logs[0].providerMessageId, 'brevo-test-42');
  assert.equal(sentLogs.body.data.summary.sent, 1);
  assert.equal(sentLogs.body.data.summary.failed, 0);

  const ownLogs = await traveller.agent.get('/api/reminders/logs').expect(200);
  assert.equal(ownLogs.body.data.length, 1);
  assert.equal(ownLogs.body.data[0].status, 'sent');
  assert.equal(ownLogs.body.data[0].document.title, 'Reminder Passport');

  const overview = await admin.get('/api/admin/overview').expect(200);
  assert.equal(overview.body.data.remindersByStatus.sent, 1);
  assert.equal(overview.body.data.stats.remindersSentLast30, 1);
});

test('admin overview and user list show online users and last sign-in details', async () => {
  const active = await registerAgent('Active Traveller');
  const away = await registerAgent('Away Traveller');
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
  await User.updateOne(
    { _id: away.user.id },
    { $set: { lastSeenAt: tenMinutesAgo, lastLoginAt: twoDaysAgo } }
  );

  const { agent: admin } = await loginAdmin('Presence Admin');
  const overview = await admin.get('/api/admin/overview').expect(200);
  assert.equal(overview.body.data.stats.totalUsers, 3);
  assert.equal(overview.body.data.stats.activeUsers, 3);
  assert.equal(overview.body.data.stats.onlineUsers, 2);
  assert.equal(overview.body.data.stats.loggedInLast24h, 2);

  const users = await admin.get('/api/admin/users').expect(200);
  const activeRow = users.body.data.find((row) => row.email === active.user.email);
  assert.equal(activeRow.isOnline, true);
  assert.ok(activeRow.lastLoginAt);
  assert.ok(activeRow.lastSeenAt);
  assert.equal(activeRow.passwordHash, undefined);

  const awayRow = users.body.data.find((row) => row.email === away.user.email);
  assert.equal(awayRow.isOnline, false);
  assert.equal(new Date(awayRow.lastLoginAt).toISOString(), twoDaysAgo.toISOString());
});

test('admin manages users and reads compliance counts without user files or document details', async () => {
  const first = await registerAgent('First Traveller');
  const second = await registerAgent('Second Traveller');
  const { agent: admin, user: adminUser } = await loginAdmin('Control Admin');

  await documentRequest(first.agent, 'post', '/api/documents', {
    type: 'passport',
    title: 'Personal Passport',
    documentNumber: 'P7654321',
    country: 'India',
    issueDate: '2020-01-01',
    expiryDate: '2099-12-31',
  }).expect(201);
  await documentRequest(first.agent, 'post', '/api/documents', {
    type: 'insurance',
    title: 'Old Insurance',
    documentNumber: 'I7654321',
    country: 'India',
    issueDate: '2019-01-01',
    expiryDate: '2020-01-01',
  }).expect(201);

  const compliance = await admin.get('/api/admin/compliance').expect(200);
  const firstRow = compliance.body.data.rows.find((row) => row.user.email === first.user.email);
  assert.equal(firstRow.total, 2);
  assert.equal(firstRow.valid, 1);
  assert.equal(firstRow.expired, 1);
  assert.equal(firstRow.expiringSoon, 0);
  assert.equal(firstRow.complianceRate, 50);
  const reportText = JSON.stringify(compliance.body);
  assert.equal(reportText.includes('Personal Passport'), false);
  assert.equal(reportText.includes('P7654321'), false);
  assert.equal(reportText.includes('filename'), false);

  const users = await admin.get('/api/admin/users').expect(200);
  assert.equal(users.body.data.length, 3);
  const firstUserRow = users.body.data.find((row) => row.email === first.user.email);
  assert.equal(firstUserRow.documentCount, 2);
  assert.equal(firstUserRow.passwordHash, undefined);
  assert.equal(JSON.stringify(users.body).includes('passwordHash'), false);

  await admin.patch(`/api/admin/users/${adminUser.id}`).send({ role: 'traveller' }).expect(400);
  await admin.patch(`/api/admin/users/${adminUser.id}`).send({ isActive: false }).expect(400);
  await admin.patch('/api/admin/users/not-an-id').send({ isActive: false }).expect(422);
  await admin.patch('/api/admin/users/64b7f0000000000000000000').send({ isActive: false }).expect(404);

  const promoted = await admin
    .patch(`/api/admin/users/${second.user.id}`)
    .send({ role: 'admin' })
    .expect(200);
  assert.equal(promoted.body.data.role, 'admin');
  await second.agent.get('/api/admin/overview').expect(200);

  await admin.patch(`/api/admin/users/${second.user.id}`).send({ isActive: false }).expect(200);
  await second.agent.get('/api/auth/me').expect(401);
  await request(app)
    .post('/api/auth/login')
    .send({ email: second.user.email, password: 'StrongPass123' })
    .expect(401);

  const overview = await admin.get('/api/admin/overview').expect(200);
  assert.equal(overview.body.data.stats.totalUsers, 3);
  assert.equal(overview.body.data.stats.activeUsers, 2);
  assert.equal(overview.body.data.stats.totalDocuments, 2);
  assert.equal(overview.body.data.documentsByType.passport, 1);
  assert.equal(overview.body.data.documentsByType.insurance, 1);
  assert.equal(overview.body.data.documentsByStatus.valid, 1);
  assert.equal(overview.body.data.documentsByStatus.expired, 1);
  assert.equal(overview.body.data.usersByRole.admin, 2);
  assert.equal(overview.body.data.usersByRole.traveller, 1);
});
