
import {
  Injectable,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmailService } from './email.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  async register(name: string, email: string, password: string) {
    email = email.trim().toLowerCase();
    name = name.trim();
    const existingUser = await this.prisma.users.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const password_hash = await bcrypt.hash(password, 12);

    try {
      const user = await this.prisma.users.create({
        data: {
          name,
          email,
          password_hash,
        },
      });

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        created_at: user.created_at,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }

      throw error;
    }
  }

  async login(email: string, password: string) {
    email = email.trim().toLowerCase();
    const user = await this.prisma.users.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      token_version: user.token_version,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      access_token: accessToken,
    };
  }

  async forgotPassword(email: string, ipAddress: string) {
    const normalizedEmail = email.trim().toLowerCase();
    this.checkResetRateLimit(ipAddress, normalizedEmail);

    const genericResponse = {
      message:
        'If an account exists for that email, we will send password reset instructions shortly.',
    };

    const user = await this.prisma.users.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });

    const testMode =
      process.env.NODE_ENV === 'test' &&
      process.env.PASSWORD_RESET_TEST_MODE === 'true';

    if (!user || (!this.emailService.isConfigured() && !testMode)) {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000);

    await this.prisma.password_reset_tokens.create({
      data: {
        user_id: user.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
      },
    });

    if (testMode) {
      return { ...genericResponse, reset_token: rawToken };
    }

    const resetUrlBase =
      process.env.PASSWORD_RESET_URL ??
      `${process.env.FRONTEND_URL ?? 'http://localhost:5173'}/reset-password`;
    const resetUrl = `${resetUrlBase}?token=${encodeURIComponent(rawToken)}`;

    try {
      await this.emailService.sendPasswordReset(user.email, resetUrl);
    } catch {
      // Keep the public response generic and never log or return the token.
    }

    return genericResponse;
  }

  async resetPassword(token: string, password: string) {
    const tokenHash = this.hashResetToken(token);
    const now = new Date();

    const result = await this.prisma.$transaction(async (transaction) => {
      const claimed = await transaction.password_reset_tokens.updateMany({
        where: {
          token_hash: tokenHash,
          used_at: null,
          expires_at: { gt: now },
        },
        data: { used_at: now },
      });

      if (claimed.count !== 1) {
        return null;
      }

      const resetToken = await transaction.password_reset_tokens.findUnique({
        where: { token_hash: tokenHash },
        select: { user_id: true },
      });

      if (!resetToken) {
        return null;
      }

      const passwordHash = await bcrypt.hash(password, 12);
      await transaction.users.update({
        where: { id: resetToken.user_id },
        data: {
          password_hash: passwordHash,
          password_changed_at: now,
          token_version: { increment: 1 },
        },
      });

      return resetToken.user_id;
    });

    if (!result) {
      throw new BadRequestException('This password reset link is invalid or expired.');
    }

    return { message: 'Your password has been reset. You can now sign in.' };
  }

  private hashResetToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private checkResetRateLimit(ipAddress: string, email: string) {
    this.checkRateLimit(`ip:${ipAddress}`, 10);
    this.checkRateLimit(`email:${email}`, 5);
  }

  private checkRateLimit(key: string, limit: number) {
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const recentRequests = resetRequestCounts.get(key) ?? [];
    const activeRequests = recentRequests.filter((timestamp) => now - timestamp < windowMs);

    if (activeRequests.length >= limit) {
      throw new HttpException(
        'Too many password reset requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    activeRequests.push(now);
    resetRequestCounts.set(key, activeRequests);
  }
}

const resetRequestCounts = new Map<string, number[]>();

// This is intentionally not reachable through the HTTP API. It exists only
// so the isolated E2E suite can start each scenario with a clean in-memory
// limiter without changing production limits or security behavior.
export function resetPasswordRateLimitStateForTests() {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Password reset rate-limit reset is test-only.');
  }

  resetRequestCounts.clear();
}
