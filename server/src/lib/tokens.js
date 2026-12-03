import jwt from 'jsonwebtoken';

export function signToken(user, { secret, expiresIn }) {
  return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn });
}

export function verifyToken(token, secret) {
  return jwt.verify(token, secret);
}
