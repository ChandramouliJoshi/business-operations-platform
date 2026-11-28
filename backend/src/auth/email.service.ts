import { Injectable, ServiceUnavailableException } from '@nestjs/common';

@Injectable()
export class EmailService {
  private readonly apiKey = process.env.RESEND_API_KEY;
  private readonly from = process.env.RESEND_FROM_EMAIL;

  isConfigured() {
    return Boolean(this.apiKey && this.from);
  }

  async sendPasswordReset(email: string, resetUrl: string) {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException('Password recovery email is not configured.');
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [email],
        subject: 'Reset your Nexora password',
        html: `<p>We received a request to reset your Nexora password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 20 minutes and can only be used once.</p>`,
      }),
    });

    if (!response.ok) {
      throw new ServiceUnavailableException('Password recovery email could not be sent.');
    }
  }
}
