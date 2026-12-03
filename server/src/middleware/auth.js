import jwt from 'jsonwebtoken';
import { verifyToken } from '../lib/tokens.js';
import { forbidden, unauthorized } from '../lib/errors.js';

// Verifies the Bearer token and loads the current user (with permissions)
// from the repository, so revoked access takes effect immediately.
export function authenticate({ repo, secret }) {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) throw unauthorized();
      let payload;
      try {
        payload = verifyToken(token, secret);
      } catch (err) {
        if (err instanceof jwt.TokenExpiredError) throw unauthorized('TOKEN_EXPIRED', 'Your session has expired. Please log in again.');
        throw unauthorized('INVALID_TOKEN', 'Your session is invalid. Please log in again.');
      }
      const user = await repo.getUserById(payload.sub);
      if (!user) throw unauthorized('INVALID_TOKEN', 'Your account no longer exists.');
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(forbidden('Only a Program Lead can perform this action.'));
    }
    next();
  };
}
