import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.config.getOrThrow<string>('SMTP_HOST'),

      port: Number(this.config.getOrThrow('SMTP_PORT')),

      secure: this.config.get('SMTP_SECURE') === 'true',

      connectionTimeout: 5000,
      socketTimeout: 10000,
    });
  }

  async send(to: string, subject: string, message: string) {
    return this.transporter.sendMail({
      from: this.config.getOrThrow<string>('SMTP_FROM'),
      to,
      subject,
      text: message,
    });
  }
}
