import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy/jwt.strategy.js';

describe('JwtStrategy token versions', () => {
  it('accepts a token with the current version', async () => {
    process.env.JWT_SECRET = 'unit-test-secret';
    const prisma = {
      users: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-id',
          email: 'user@example.com',
          token_version: 2,
        }),
      },
    };
    const strategy = new JwtStrategy(prisma as any);

    await expect(strategy.validate({ sub: 'user-id', email: 'user@example.com', token_version: 2 }))
      .resolves.toEqual({ userId: 'user-id', email: 'user@example.com' });
  });

  it('rejects old and pre-version reset tokens after the version increments', async () => {
    process.env.JWT_SECRET = 'unit-test-secret';
    const prisma = {
      users: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-id',
          email: 'user@example.com',
          token_version: 1,
        }),
      },
    };
    const strategy = new JwtStrategy(prisma as any);

    await expect(strategy.validate({ sub: 'user-id', email: 'user@example.com', token_version: 0 }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(strategy.validate({ sub: 'user-id', email: 'user@example.com' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });
});
