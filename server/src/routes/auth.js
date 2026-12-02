import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { asyncHandler, badRequest, unauthorized } from '../lib/errors.js';
import { signToken } from '../lib/tokens.js';
import { publicUser } from '../lib/access.js';

// A fixed hash so unknown IDs take the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 8);

export function authRouter({ repo, config, authenticate }) {
  const router = Router();

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      // "loginId" is the staff ID; the account email is accepted as well.
      const { loginId, email, password } = req.body || {};
      const id = typeof loginId === 'string' ? loginId : email;
      if (typeof id !== 'string' || typeof password !== 'string' || !id.trim() || !password) {
        throw badRequest('INVALID_CREDENTIALS_FORMAT', 'ID and password are required.');
      }
      const user = await repo.findUserByLogin(id.trim());
      const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
      if (!user || !ok) throw unauthorized('INVALID_CREDENTIALS', 'Incorrect ID or password.');
      const token = signToken(user, { secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
      res.json({ token, user: publicUser(user) });
    }),
  );

  router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

  return router;
}
