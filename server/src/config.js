import 'dotenv/config';
import { DEFAULT_THRESHOLDS } from '../../src/utils/index.js';

const isProduction = process.env.NODE_ENV === 'production';

function numberFromEnv(name, fallback) {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : fallback;
}

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProduction) throw new Error('JWT_SECRET must be set in production.');
  jwtSecret = 'dev-only-insecure-secret';
  console.warn('[config] JWT_SECRET not set: using an insecure development secret.');
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  dataSource: process.env.DATA_SOURCE || (process.env.DATABASE_URL ? 'prisma' : 'memory'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  thresholds: {
    attendance: numberFromEnv('AT_RISK_ATTENDANCE', DEFAULT_THRESHOLDS.attendance),
    submission: numberFromEnv('AT_RISK_SUBMISSION', DEFAULT_THRESHOLDS.submission),
  },
};
