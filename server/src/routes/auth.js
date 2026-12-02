import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler, badRequest, unauthorized } from '../lib/errors.js';
import { signToken } from '../lib/tokens.js';
import { publicUser } from '../lib/access.js';

// A fixed hash so unknown emails take the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 8);

export function authRouter({ repo, config, authenticate }) {
  const router = Router();

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        throw badRequest('INVALID_CREDENTIALS_FORMAT', 'Email and password are required.');
      }
      const user = await repo.findUserByEmail(email.trim());
      const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
      if (!user || !ok) throw unauthorized('INVALID_CREDENTIALS', 'Incorrect email or password.');
      const token = signToken(user, { secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
      res.json({ token, user: publicUser(user) });
    }),
  );

  router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

  return router;
}
