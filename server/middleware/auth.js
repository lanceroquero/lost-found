import jwt from 'jsonwebtoken';
import { HttpError } from '../errors.js';

export const createAuth = ({ repo, jwtSecret, jwtExpiresIn }) => {
  const signToken = (user) => jwt.sign({ sub: String(user.user_id), role: user.role }, jwtSecret, { algorithm: 'HS256', expiresIn: jwtExpiresIn });

  // Needs a valid "Authorization: Bearer <token>" header. Sets req.user.
  const requireAuth = (req, res, next) => {
    const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Log in to continue.');

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw new HttpError(401, 'Your session has expired. Please log in again.');
    }
    // Read the user again on every request, so a suspended account stops working at once.
    const user = repo.findUserById(Number(payload.sub));
    if (!user) throw new HttpError(401, 'Your session has expired. Please log in again.');
    if (user.account_status !== 'active') throw new HttpError(403, 'Your account is suspended. Contact an administrator.');

    req.user = { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role };
    res.set('X-Renewed-Token', signToken(user)); // sliding session: 15 minutes since the last request
    next();
  };

  const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') throw new HttpError(403, 'Administrators only.');
    next();
  };

  return { signToken, requireAuth, requireAdmin };
};
