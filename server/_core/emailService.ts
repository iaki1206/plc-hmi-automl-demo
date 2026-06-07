import nodemailer from "nodemailer";
import { logger } from "../logger";

// Create a reusable transporter object using SMTP transport
let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.SMTP_PORT || "465", 10);

  if (!user || !pass) {
    logger.warn(
      "[EmailService] SMTP credentials not configured. Emails will be logged to console instead of sent."
    );
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465, false for other ports
    auth: {
      user,
      pass,
    },
  });

  return transporter;
}

export async function sendVerificationCode(to: string, code: string) {
  const mailer = getTransporter();

  const subject = "Hermes Platform - Verification Code";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
      <h2 style="color: #2c3e50; text-align: center;">Welcome to Hermes Platform</h2>
      <p style="font-size: 16px; color: #555;">Please use the following 6-digit code to verify your email address and securely log in:</p>
      <div style="text-align: center; margin: 30px 0;">
        <span style="display: inline-block; padding: 15px 30px; font-size: 24px; font-weight: bold; background-color: #f4f6f9; border-radius: 6px; letter-spacing: 5px; color: #333;">${code}</span>
      </div>
      <p style="font-size: 14px; color: #888;">This code will expire in 10 minutes. If you did not request this code, please ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #eaeaea; margin: 20px 0;" />
      <p style="font-size: 12px; color: #aaa; text-align: center;">&copy; ${new Date().getFullYear()} Hermes Platform. All rights reserved.</p>
    </div>
  `;

  if (!mailer) {
    // If SMTP is not configured, just log it so the developer can see it and test it
    console.log(`\n\n=========================================`);
    console.log(`📧 MOCK EMAIL SENT TO: ${to}`);
    console.log(`🔑 VERIFICATION CODE: ${code}`);
    console.log(`=========================================\n\n`);
    return true;
  }

  try {
    const info = await mailer.sendMail({
      from: `"Hermes Auth" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info(
      `[EmailService] Verification email sent to ${to}: ${info.messageId}`
    );
    return true;
  } catch (error) {
    logger.error(
      `[EmailService] Failed to send verification email to ${to}:`,
      error
    );
    throw new Error("Failed to send email");
  }
}
