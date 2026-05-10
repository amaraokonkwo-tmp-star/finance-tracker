const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

const base = '/api/auth';

describe('auth', () => {
  // ── helpers ──────────────────────────────────────────────────
  const registerUser = (overrides = {}) =>
    request(app)
      .post(`${base}/register`)
      .send({ name: 'Amara Okonkwo', email: 'amara@test.com', password: 'pass123ABC', ...overrides });

  const loginUser = (overrides = {}) =>
    request(app)
      .post(`${base}/login`)
      .send({ email: 'amara@test.com', password: 'pass123ABC', ...overrides });

  // ── POST /register ──────────────────────────────────────────
  describe('POST /register', () => {
    it('creates a user and returns tokens', async () => {
      const res = await registerUser();

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('success');
      expect(res.body.data.user.email).toBe('amara@test.com');
      expect(res.body.data.user).not.toHaveProperty('password');
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
    });

    it('returns 409 when email is already registered', async () => {
      await registerUser();
      const res = await registerUser();

      expect(res.status).toBe(409);
      expect(res.body.status).toBe('fail');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(app)
        .post(`${base}/register`)
        .send({ email: 'a@b.com', password: 'pass123ABC' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
    });

    it('returns 400 when email is invalid', async () => {
      const res = await request(app)
        .post(`${base}/register`)
        .send({ name: 'Test', email: 'not-an-email', password: 'pass123ABC' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
    });

    it('returns 400 when password is too short', async () => {
      const res = await request(app)
        .post(`${base}/register`)
        .send({ name: 'Test', email: 'a@b.com', password: 'short' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
    });
  });

  // ── POST /login ─────────────────────────────────────────────
  describe('POST /login', () => {
    beforeEach(async () => { await registerUser(); });

    it('logs in with correct credentials', async () => {
      const res = await loginUser();

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.accessToken).toBeDefined();
    });

    it('returns 401 for wrong password', async () => {
      const res = await loginUser({ password: 'wrongpassword1!' });

      expect(res.status).toBe(401);
      expect(res.body.status).toBe('fail');
    });

    it('returns 401 for unregistered email', async () => {
      const res = await request(app)
        .post(`${base}/login`)
        .send({ email: 'nobody@test.com', password: 'anypassword123' });

      expect(res.status).toBe(401);
      expect(res.body.status).toBe('fail');
    });

    it('returns 400 when email is missing', async () => {
      const res = await request(app)
        .post(`${base}/login`)
        .send({ password: 'pass123ABC' });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe('fail');
    });
  });

  // ── POST /refresh ────────────────────────────────────────────
  describe('POST /refresh', () => {
    beforeEach(async () => { await registerUser(); });

    it('issues new tokens with a valid refresh token', async () => {
      const { body } = await request(app)
        .post(`${base}/login`)
        .send({ email: 'amara@test.com', password: 'pass123ABC' });
      const { refreshToken } = body.data;

      const res = await request(app)
        .post(`${base}/refresh`)
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
    });

    it('returns 401 for an invalid refresh token', async () => {
      const res = await request(app)
        .post(`${base}/refresh`)
        .send({ refreshToken: 'not.a.token' });

      expect(res.status).toBe(401);
    });
  });

  // ── POST /logout ─────────────────────────────────────────────
  describe('POST /logout', () => {
    beforeEach(async () => { await registerUser(); });

    it('succeeds even without a token', async () => {
      const res = await request(app).post(`${base}/logout`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
    });

    it('clears the stored refresh token', async () => {
      const { body: loginRes } = await loginUser();
      const { accessToken, refreshToken } = loginRes.data;

      await request(app)
        .post(`${base}/logout`)
        .set('Authorization', `Bearer ${accessToken}`);

      // Verify refresh token is no longer valid after logout
      const res = await request(app)
        .post(`${base}/refresh`)
        .send({ refreshToken });

      expect(res.status).toBe(401);
    });
  });

  // ── Password hashing ────────────────────────────────────────
  describe('password', () => {
    it('stores a bcrypt-hashed password, not plaintext', async () => {
      await registerUser();
      const user = await User.findOne({ email: 'amara@test.com' }).select('+password');
      expect(user).not.toBeNull();
      expect(user.password).not.toBe('pass123ABC');
      expect(user.password).toMatch(/^\$2[aby]?\$/); // bcrypt format
    });
  });
});
