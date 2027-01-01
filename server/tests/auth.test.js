import './helpers/testEnv.js';
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../src/app.js';
import ReminderSetting from '../src/models/ReminderSetting.js';
import User from '../src/models/User.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers/testDb.js';

before(startTestDb);
after(stopTestDb);
beforeEach(clearTestDb);

const traveller = {
  name: 'Asha Traveller',
  email: 'asha@test.local',
  password: 'StrongPass123',
};

function cookieHeader(response) {
  return (response.headers['set-cookie'] || []).join('; ');
}

test('register creates a traveller, hashes the password, sets an httpOnly cookie and default reminders', async () => {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send(traveller).expect(201);

  assert.equal(response.body.success, true);
  assert.equal(response.body.data.email, traveller.email);
  assert.equal(response.body.data.role, 'traveller');
  assert.equal(response.body.data.passwordHash, undefined);
  assert.equal(response.body.data.password, undefined);

  const setCookie = cookieHeader(response);
  assert.match(setCookie, /svtd_token=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);

  const stored = await User.findOne({ email: traveller.email }).select('+passwordHash');
  assert.ok(stored);
  assert.notEqual(stored.passwordHash, traveller.password);
  assert.equal(await bcrypt.compare(traveller.password, stored.passwordHash), true);

  const settings = await ReminderSetting.findOne({ user: stored._id });
  assert.deepEqual(settings.offsetsDays, [90, 60, 30]);
  assert.equal(settings.emailEnabled, true);

  const me = await agent.get('/api/auth/me').expect(200);
  assert.equal(me.body.data.email, traveller.email);
});

test('register rejects invalid input, role injection and duplicate emails', async () => {
  const weak = await request(app)
    .post('/api/auth/register')
    .send({ name: 'A', email: 'not-an-email', password: 'short' })
    .expect(422);
  assert.equal(weak.body.success, false);
  assert.ok(Array.isArray(weak.body.errors));

  const injected = await request(app)
    .post('/api/auth/register')
    .send({ ...traveller, role: 'admin' })
    .expect(422);
  assert.equal(injected.body.success, false);

  await request(app).post('/api/auth/register').send(traveller).expect(201);
  const duplicate = await request(app)
    .post('/api/auth/register')
    .send({ ...traveller, name: 'Second Account' })
    .expect(409);
  assert.match(duplicate.body.message, /already exists/i);
});

test('login, session check and logout work with cookies', async () => {
  await request(app).post('/api/auth/register').send(traveller).expect(201);

  const wrong = await request(app)
    .post('/api/auth/login')
    .send({ email: traveller.email, password: 'WrongPass123' })
    .expect(401);
  assert.equal(wrong.body.message, 'Invalid email or password.');

  const agent = request.agent(app);
  const login = await agent
    .post('/api/auth/login')
    .send({ email: traveller.email.toUpperCase(), password: traveller.password })
    .expect(200);
  assert.equal(login.body.data.email, traveller.email);

  await agent.get('/api/auth/me').expect(200);
  const logout = await agent.post('/api/auth/logout').expect(200);
  assert.match(cookieHeader(logout), /svtd_token=;/);

  await agent.get('/api/auth/me').expect(401);
});

test('inactive accounts cannot sign in and protected routes reject missing sessions', async () => {
  const stored = await User.create({
    name: 'Inactive User',
    email: 'inactive@test.local',
    passwordHash: await bcrypt.hash('StrongPass123', 4),
    role: 'traveller',
    isActive: false,
  });
  assert.ok(stored);

  await request(app)
    .post('/api/auth/login')
    .send({ email: 'inactive@test.local', password: 'StrongPass123' })
    .expect(401);

  await request(app).get('/api/documents').expect(401);
  await request(app).get('/api/dashboard').expect(401);
  await request(app).get('/api/admin/overview').expect(401);
});

test('travellers cannot enter admin routes; admins can', async () => {
  const travellerAgent = request.agent(app);
  await travellerAgent.post('/api/auth/register').send(traveller).expect(201);
  await travellerAgent.get('/api/admin/overview').expect(403);

  await User.create({
    name: 'Admin User',
    email: 'admin@test.local',
    passwordHash: await bcrypt.hash('AdminPass123', 4),
    role: 'admin',
    isActive: true,
  });
  const adminAgent = request.agent(app);
  const login = await adminAgent
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'AdminPass123' })
    .expect(200);
  assert.equal(login.body.data.role, 'admin');

  const overview = await adminAgent.get('/api/admin/overview').expect(200);
  assert.equal(overview.body.data.stats.totalUsers, 2);
  assert.equal(overview.body.data.usersByRole.admin, 1);
  assert.equal(overview.body.data.usersByRole.traveller, 1);
});

test('CORS and origin checks allow only configured client origins', async () => {
  const allowed = await request(app)
    .post('/api/auth/login')
    .set('Origin', 'http://127.0.0.1:5174')
    .send({ email: 'nobody@test.local', password: 'WrongPass123' })
    .expect(401);
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://127.0.0.1:5174');
  assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

  const blockedOrigin = await request(app)
    .post('/api/auth/login')
    .set('Origin', 'https://evil.example')
    .send({ email: 'nobody@test.local', password: 'WrongPass123' })
    .expect(403);
  assert.match(blockedOrigin.body.message, /not allowed/i);

  const blockedReferer = await request(app)
    .post('/api/auth/login')
    .set('Referer', 'https://evil.example/page')
    .send({ email: 'nobody@test.local', password: 'WrongPass123' })
    .expect(403);
  assert.match(blockedReferer.body.message, /not allowed/i);
});

test('profile update and password change invalidate other sessions', async () => {
  const first = request.agent(app);
  const registered = await first.post('/api/auth/register').send(traveller).expect(201);
  const second = request.agent(app);
  await second.post('/api/auth/login').send({ email: traveller.email, password: traveller.password }).expect(200);

  const updated = await first.patch('/api/auth/profile').send({ name: 'Asha Updated' }).expect(200);
  assert.equal(updated.body.data.name, 'Asha Updated');

  const wrongCurrent = await first
    .patch('/api/auth/password')
    .send({ currentPassword: 'WrongPass123', newPassword: 'NewStrongPass456' })
    .expect(400);
  assert.match(wrongCurrent.body.message, /incorrect/i);

  const changed = await first
    .patch('/api/auth/password')
    .send({ currentPassword: traveller.password, newPassword: 'NewStrongPass456' })
    .expect(200);
  assert.match(changed.body.message || changed.body.data.message, /updated/i);

  await second.get('/api/auth/me').expect(401);
  const me = await first.get('/api/auth/me').expect(200);
  assert.equal(me.body.data.id, registered.body.data.id);

  await request(app)
    .post('/api/auth/login')
    .send({ email: traveller.email, password: traveller.password })
    .expect(401);
  await request(app)
    .post('/api/auth/login')
    .send({ email: traveller.email, password: 'NewStrongPass456' })
    .expect(200);
});
