import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name)
  private transporter: Transporter

  constructor(private readonly config: ConfigService) {
    const rawPort = Number(this.config.get<number>('MAIL_PORT', 587))
    const rawSecure = this.config.get<string | boolean>('MAIL_SECURE', false)
    const isSecure = (rawSecure === true || rawSecure === 'true') && rawPort === 465

    this.transporter = nodemailer.createTransport({
      host:   this.config.get<string>('MAIL_HOST', 'smtp.gmail.com'),
      port:   rawPort,
      requireTLS: !isSecure, connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,
      secure: isSecure, // false for port 587 (STARTTLS), true only for port 465
      auth: {
        user: this.config.get<string>('MAIL_USER'),
        pass: this.config.get<string>('MAIL_PASS'), // Gmail App Password
      },
    })
  }

  async sendSecurityMessage(mail: { to: string; subject: string; text: string }) {
    const escape = (value: string) => value.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
    await this.transporter.sendMail({ from: { name: this.config.get('MAIL_FROM_NAME') || 'DigiAbroad', address: this.config.get('MAIL_FROM_EMAIL') || this.config.getOrThrow('MAIL_USER') }, to: mail.to, subject: mail.subject, text: mail.text, html: this.baseTemplate(mail.subject === 'DigiAbroad: Complete your pending documents' ? this.documentRequestTemplate(mail.text) : '<h1>DigiAbroad account security</h1><p>'+escape(mail.text).replace(/\n/g,'<br>')+'</p>') });
  }

  private documentRequestTemplate(text: string) {
    const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
    const raw=text.match(/Upload pending document: (https?:\/\/[^\s]+)/)?.[1];
    const origin=new URL(this.config.get<string>('FRONTEND_URL','http://localhost:3000'));
    let button='';
    if(raw){const link=new URL(raw);if(link.origin===origin.origin&&link.pathname==='/document-upload')button='<p><a class="btn" style="display:inline-block;box-sizing:border-box;max-width:100%;min-height:44px;background:#1B3A6B;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700" href="'+escape(link.href)+'">Upload pending document</a></p>';}
    const label=text.match(/Pending document: ([^\n]+)/)?.[1] || 'Requested document';
    const copy=button?text.replace(/Upload pending document: https?:\/\/[^\s]+/,'Use the secure upload button below.').replace(/Pending document: [^\n]+/,''):text;
    return '<h1 class="title">Action required: Complete your study abroad documents</h1><ul style="padding:0;list-style:none"><li style="background:#F1F5F9;border:1px solid #E2E8F0;border-radius:8px;padding:14px;margin:16px 0"><strong>'+escape(label)+'</strong> - Pending</li></ul><p class="desc" style="overflow-wrap:anywhere">'+escape(copy).replace(/\n/g,'<br>')+'</p>'+button+'<p class="desc">Private student link. Do not forward it or send document contents by email.</p>';
  }

  // ─── OTP Verification ──────────────────────────────────────────────────────

  async sendOtp(email: string, firstName: string, otp: string): Promise<void> {
    const html = this.otpTemplate(firstName, otp)
    await this.send({
      to:      email,
      subject: `${otp} is your DigiAbroad verification code`,
      html,
    })
  }

  // ─── Forgot Password ────────────────────────────────────────────────────────

  async sendPasswordResetLink(
    email: string,
    firstName: string,
    resetToken: string,
  ): Promise<void> {
    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000')
    const resetLink   = `${frontendUrl}/reset-password?token=${resetToken}`
    const html        = this.passwordResetTemplate(firstName, resetLink)
    await this.send({
      to:      email,
      subject: 'Reset your DigiAbroad password',
      html,
    })
  }

  // ─── Forgot Username ────────────────────────────────────────────────────────

  async sendUsername(email: string, firstName: string, username: string): Promise<void> {
    const html = this.usernameTemplate(firstName, username)
    await this.send({
      to:      email,
      subject: 'Your DigiAbroad username',
      html,
    })
  }

  // ─── Internal send ──────────────────────────────────────────────────────────

  private async send(opts: { to: string; subject: string; html: string }): Promise<void> {
    const fromName  = this.config.get<string>('MAIL_FROM_NAME', 'DigiAbroad')
    const fromEmail = this.config.get<string>('MAIL_FROM_EMAIL') ||
      this.config.get<string>('EMAIL_FROM') || this.config.get<string>('MAIL_USER')

    try {
      const info = await this.transporter.sendMail({
        from:    `"${fromName}" <${fromEmail}>`,
        to:      opts.to,
        subject: opts.subject,
        html:    opts.html,
      })
      this.logger.log(`Email sent → ${opts.to} [${info.messageId}]`)
    } catch (err) {
      this.logger.error('Email delivery failed; provider details redacted')
      throw err
    }
  }

  // ─── HTML Templates ─────────────────────────────────────────────────────────

  private baseTemplate(content: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>DigiAbroad</title>
<style>
  body { margin:0; padding:0; background-color:#F1F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased; }
  table { border-collapse: collapse; }
  .email-container { max-width:600px; margin:36px auto; background-color:#FFFFFF; border-radius:12px; overflow:hidden; border: 1px solid #E2E8F0; box-shadow: 0 4px 12px rgba(15, 39, 68, 0.06); }
  @media(max-width:480px) { .header-td,.content-td { padding:24px 20px !important; } .header-td img { max-width:100% !important; height:auto !important; } }
  .header-table { width:100%; background-color:#1B3A6B; }
  .header-td { padding: 32px 40px; }
  .brand-logo { color:#FFFFFF; font-size:24px; font-weight:800; letter-spacing:-0.5px; margin:0; }
  .brand-logo span { color:#2563EB; font-weight:800; }
  .brand-sub { color:#93C5FD; font-size:11px; text-transform:uppercase; letter-spacing:1.5px; font-weight:600; margin-top:4px; display:block; }
  .content-td { padding: 40px; color:#1E293B; }
  .title { font-size:22px; font-weight:700; color:#0F2744; margin:0 0 12px; letter-spacing:-0.3px; }
  .greeting { font-size:15px; font-weight:600; color:#334155; margin:0 0 16px; }
  .desc { font-size:15px; color:#475569; line-height:1.65; margin:0 0 24px; }
  .otp-wrapper { text-align:center; margin: 30px 0; }
  .otp-card { display:inline-block; background-color:#F8FAFC; border: 2px dashed #2563EB; border-radius:12px; padding: 18px 36px; }
  .otp-digit { font-size:40px; font-weight:800; color:#1B3A6B; letter-spacing:14px; font-family: monospace, Courier, sans-serif; margin-left: 14px; }
  .otp-expiry { font-size:12px; color:#64748B; font-weight:500; margin-top:10px; }
  .info-box { background-color:#F8FAFC; border-left: 4px solid #1B3A6B; padding: 14px 18px; border-radius: 0 8px 8px 0; margin: 24px 0; }
  .info-box p { margin:0; font-size:13px; color:#475569; line-height:1.55; }
  .destinations-badge { display:inline-block; background-color:#EFF6FF; color:#1E40AF; font-size:12px; font-weight:600; padding: 6px 14px; border-radius: 9999px; margin-top: 10px; }
  .footer-td { background-color:#F8FAFC; padding: 24px 40px; border-top: 1px solid #E2E8F0; text-align:center; }
  .footer-p { font-size:12px; color:#94A3B8; line-height:1.65; margin:0; }
</style>
</head>
<body>
<div style="background-color:#F1F5F9; padding: 24px 12px;">
  <table role="presentation" class="email-container" width="100%" align="center">
    <!-- Header -->
    <tr class="header-table">
      <td class="header-td">
        <a href="https://digiabroad.com/" style="display:inline-block;background:#fff;padding:12px;border-radius:8px"><img src="https://digiabroad.com/branding/digiabroad/logos/horizontal-with-domain.png" width="220" alt="DigiAbroad" style="display:block;width:220px;height:auto;border:0" /></a>
        <span class="brand-sub">AI Study Abroad Operating System</span>
      </td>
    </tr>
    <!-- Main Content -->
    <tr>
      <td class="content-td">
        ${content}
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td class="footer-td">
        <p class="footer-p">
          <a href="https://digiabroad.com/">DigiAbroad &middot; digiabroad.com</a><br/>
          Secure 2.5-Year Global Study &amp; Visa Operating System<br/>
          Canada &middot; Ireland &middot; UAE (Dubai) &middot; Australia &middot; UK
        </p>
      </td>
    </tr>
  </table>
</div>
</body>
</html>`
  }

  private otpTemplate(firstName: string, otp: string): string {
    return this.baseTemplate(`
      <h2 class="title">Verify Your Email Address</h2>
      <p class="greeting">Hello ${firstName || 'Student'},</p>
      <p class="desc">
        Welcome to <strong>DigiAbroad</strong>. To activate your student account and safeguard your study abroad profile, please enter the following 4-digit verification code:
      </p>

      <div class="otp-wrapper">
        <div class="otp-card">
          <div class="otp-digit">${otp}</div>
          <div class="otp-expiry">Valid for 10 minutes &middot; One-time use only</div>
        </div>
      </div>

      <div class="info-box">
        <p><strong>Security Notice:</strong> Do not share this verification code with anyone. DigiAbroad advisors and consular officers will never request your OTP.</p>
      </div>

      <p class="desc" style="font-size:13px; color:#64748B; margin-bottom:8px;">
        Once verified, you will have immediate access to your visa document audit, financial checklist (GIC &amp; Sperrkonto), and AI mock interview prep.
      </p>
      
      <div>
        <span class="destinations-badge">Destinations: Canada &middot; Ireland &middot; UAE (Dubai) &middot; Australia &middot; UK</span>
      </div>
    `)
  }

  private passwordResetTemplate(firstName: string, resetLink: string): string {
    return this.baseTemplate(`
      <h2 class="title">Reset Your Password</h2>
      <p class="greeting">Hello ${firstName || 'Student'},</p>
      <p class="desc">
        We received a request to reset the password for your DigiAbroad account. Click the button below to securely set a new password:
      </p>

      <div style="text-align:center; margin: 30px 0;">
        <a href="${resetLink}" style="display:inline-block; background-color:#1B3A6B; color:#FFFFFF !important; text-decoration:none; font-size:15px; font-weight:700; padding:14px 36px; border-radius:8px; box-shadow:0 2px 6px rgba(27,58,107,0.25);">Reset Password</a>
      </div>

      <p class="desc" style="font-size:13px; color:#64748B;">This password reset link will expire in <strong>15 minutes</strong>.</p>
      <div class="info-box">
        <p>If you did not request a password reset, please disregard this email or report it to security.</p>
      </div>
    `)
  }

  private usernameTemplate(firstName: string, username: string): string {
    return this.baseTemplate(`
      <h2 class="title">Your DigiAbroad Student ID</h2>
      <p class="greeting">Hello ${firstName || 'Student'},</p>
      <p class="desc">Here is the username associated with your DigiAbroad account:</p>
      <div class="otp-wrapper">
        <div class="otp-card" style="padding:14px 28px;">
          <div style="font-size:20px; font-weight:700; color:#1B3A6B;">${username}</div>
        </div>
      </div>
      <p class="desc" style="font-size:13px;">You can use either your registered email address or your username to sign in to your student dashboard.</p>
    `)
  }
}
