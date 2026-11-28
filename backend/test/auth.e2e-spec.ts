
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHash, randomBytes } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';
import { createTestApp } from './helpers/create-test-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetPasswordRateLimitStateForTests } from '../src/auth/auth.service.js';

// The test-only handoff is enabled only for this isolated E2E process. It is
// never enabled by production configuration and is not returned in production.
process.env.PASSWORD_RESET_TEST_MODE = 'true';

describe('Authentication E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testEmail = `auth-test-${Date.now()}@example.com`;
  const testPassword = 'TestPassword@123';
  const testName = 'Authentication Test User';

  let registeredUserId: string;
  let accessToken: string;

  beforeAll(async () => {
    const testApplication = await createTestApp();

    app = testApplication.app;
    prisma = testApplication.prisma;
  });

  afterAll(async () => {
    // Delete only the user created by this test suite.
    if (registeredUserId) {
      await prisma.users.deleteMany({
        where: { id: registeredUserId },
      });
    }

    if (app) {
      await app.close();
    }
  });

  describe('POST /auth/register', () => {
    it('should register a new user', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: testName,
          email: testEmail,
          password: testPassword,
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe(testName);
      expect(response.body.email).toBe(testEmail);
      expect(response.body).not.toHaveProperty('password_hash');

      registeredUserId = response.body.id;

      const storedUser = await prisma.users.findUnique({
        where: { id: registeredUserId },
      });

      expect(storedUser).not.toBeNull();
      expect(storedUser?.password_hash).not.toBe(testPassword);
    });

    it.each([
      'password',
      'Password',
      'PasswordOnly',
      'Password123',
      'password@123',
      'PASSWORD@123',
      'Password@',
    ])('should reject weak password %j without creating a user', async (password) => {
      const email = `weak-password-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Weak Password Test User',
          email,
          password,
        })
        .expect(400);

      const storedUser = await prisma.users.findUnique({
        where: { email },
      });

      expect(storedUser).toBeNull();
    });

    it('should reject registration with an existing email', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: testName,
          email: testEmail,
          password: testPassword,
        })
        .expect(409);
    });
  });

  describe('POST /auth/login', () => {
    it('should log in with valid credentials', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
        })
        .expect(201);

      expect(response.body).toHaveProperty('access_token');

      accessToken = response.body.access_token;
    });

    it('should reject an incorrect password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: testEmail,
          password: 'WrongPassword@123',
        })
        .expect(401);
    });

    it('should reject an unknown email', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'unknown-auth-user@example.com',
          password: testPassword,
        })
        .expect(401);
    });
  });

  describe('GET /auth/me', () => {
    it('should reject requests without a JWT', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .expect(401);
    });

    it('should reject an invalid JWT', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('should return the authenticated user with a valid JWT', async () => {
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.userId).toBe(registeredUserId);
      expect(response.body.email).toBe(testEmail);
    });
  });

  describe('Password recovery', () => {
    beforeEach(() => {
      resetPasswordRateLimitStateForTests();
    });

    it('returns a generic response for an unknown account', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: `unknown-reset-${Date.now()}@example.com` })
        .expect(201);

      expect(response.body.message).toContain('If an account exists');
      expect(response.body).not.toHaveProperty('reset_token');
    });

    it('returns a test-only reset token for an existing account', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testEmail })
        .expect(201);

      expect(response.body.message).toContain('If an account exists');
      expect(response.body.reset_token).toMatch(/^[a-f0-9]{64}$/);

      const storedToken = await prisma.password_reset_tokens.findFirst({
        where: { user_id: registeredUserId },
        orderBy: { created_at: 'desc' },
      });
      expect(storedToken?.token_hash).not.toBe(response.body.reset_token);
      expect(storedToken?.token_hash).toHaveLength(64);
    });

    it('rejects weak passwords and mismatched confirmation before consuming a token', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testEmail })
        .expect(201);
      const token = response.body.reset_token;

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token, password: 'Password123', passwordConfirmation: 'Password123' })
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token, password: 'NewPassword@123', passwordConfirmation: 'Different@123' })
        .expect(400);
    });

    it('rejects invalid and expired tokens', async () => {
      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: 'a'.repeat(64), password: 'NewPassword@123', passwordConfirmation: 'NewPassword@123' })
        .expect(400);

      const expiredToken = randomBytes(32).toString('hex');
      await prisma.password_reset_tokens.create({
        data: {
          user_id: registeredUserId,
          token_hash: createHash('sha256').update(expiredToken).digest('hex'),
          expires_at: new Date(Date.now() - 1_000),
        },
      });

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: expiredToken, password: 'NewPassword@123', passwordConfirmation: 'NewPassword@123' })
        .expect(400);
    });

    it('resets the password, invalidates the token and rejects the old password', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testEmail })
        .expect(201);
      const token = response.body.reset_token;
      const newPassword = 'ResetPassword@456';

      const resetResponse = await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token, password: newPassword, passwordConfirmation: newPassword });
      expect(resetResponse.status, JSON.stringify(resetResponse.body)).toBe(201);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token, password: 'AnotherPassword@789', passwordConfirmation: 'AnotherPassword@789' })
        .expect(400);

      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testEmail, password: testPassword })
        .expect(401);

      const loginResponse = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testEmail, password: newPassword })
        .expect(201);

      expect(loginResponse.body).toHaveProperty('access_token');

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${loginResponse.body.access_token}`)
        .expect(200);

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    });

    it('rate limits repeated reset requests without revealing account state', async () => {
      const email = `rate-limit-${Date.now()}@example.com`;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await request(app.getHttpServer())
          .post('/auth/forgot-password')
          .send({ email })
          .expect(201);
      }

      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email })
        .expect(429);
    });

    it('allows exactly one winner for concurrent reset attempts', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: testEmail })
        .expect(201);
      expect(response.body.reset_token, JSON.stringify(response.body)).toMatch(/^[a-f0-9]{64}$/);
      const token = response.body.reset_token;
      const payload = {
        token,
        password: 'ConcurrentPassword@123',
        passwordConfirmation: 'ConcurrentPassword@123',
      };

      const results = await Promise.all([
        request(app.getHttpServer()).post('/auth/reset-password').send(payload),
        request(app.getHttpServer()).post('/auth/reset-password').send(payload),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual([201, 400]);
    });

  });
});
