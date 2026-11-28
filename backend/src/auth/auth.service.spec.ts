import { AuthService } from './auth.service.js';
import { HttpException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let emailService: any;

  beforeEach(async () => {
    prisma = {
      users: { findUnique: vi.fn() },
      password_reset_tokens: { create: vi.fn() },
    };
    emailService = {
      isConfigured: vi.fn(() => false),
      sendPasswordReset: vi.fn(),
    };
    service = new AuthService(prisma, { signAsync: vi.fn() } as any, emailService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('enforces the IP limit independently of the email address', async () => {
    prisma.users.findUnique.mockResolvedValue(null);
    const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;

    for (let index = 0; index < 10; index += 1) {
      await expect(service.forgotPassword(`user-${index}@example.com`, ip))
        .resolves.toEqual(expect.objectContaining({ message: expect.stringContaining('If an account exists') }));
    }

    const error = await service
      .forgotPassword('another-user@example.com', ip)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
  });

  it('never returns a reset token when production email delivery fails', async () => {
    const previousMode = process.env.PASSWORD_RESET_TEST_MODE;
    const previousNodeEnv = process.env.NODE_ENV;
    delete process.env.PASSWORD_RESET_TEST_MODE;
    process.env.NODE_ENV = 'production';
    prisma.users.findUnique.mockResolvedValue({ id: 'user-id', email: 'user@example.com' });
    prisma.password_reset_tokens.create.mockResolvedValue({});
    emailService.isConfigured.mockReturnValue(true);
    emailService.sendPasswordReset.mockRejectedValue(new Error('provider unavailable'));

    const response = await service.forgotPassword('user@example.com', '203.0.113.4');

    expect(response).not.toHaveProperty('reset_token');
    expect(response.message).toContain('If an account exists');

    if (previousMode === undefined) delete process.env.PASSWORD_RESET_TEST_MODE;
    else process.env.PASSWORD_RESET_TEST_MODE = previousMode;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  });
});
