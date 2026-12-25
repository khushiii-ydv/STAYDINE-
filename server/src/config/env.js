import dotenv from 'dotenv';

dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  SESSION_TTL_HOURS: Number(process.env.SESSION_TTL_HOURS) || 24,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
  MFA_ENCRYPTION_KEY: process.env.MFA_ENCRYPTION_KEY || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'StayDine <no-reply@staydine.local>',
  SEED_SUPER_ADMIN_EMAIL: (process.env.SEED_SUPER_ADMIN_EMAIL || '').trim().toLowerCase(),
};

export const validateEnv = () => {
  const missing = [];
  if (!env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!env.JWT_SECRET) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    const message = `Missing required environment variables: ${missing.join(', ')}`;
    if (env.NODE_ENV === 'production') {
      throw new Error(message);
    }
    console.warn(`[env] Warning: ${message}`);
  }

  if (env.NODE_ENV === 'production' && !env.MFA_ENCRYPTION_KEY) {
    console.warn('[env] Warning: MFA_ENCRYPTION_KEY is not set; deriving key from JWT_SECRET.');
  }
};
