import express from 'express';
import bcrypt from 'bcryptjs';
import { validateLogin, validateRegistration } from '../../src/js/logic.js';
import { HttpError } from '../errors.js';

const publicUser = ({ user_id, full_name, email, role, account_status }) => ({ user_id, full_name, email, role, account_status });

export const authRouter = ({ repo, auth, bcryptRounds }) => {
  const router = express.Router();
  // Compared against when the email is unknown, so a wrong email and a wrong password take the same time.
  const dummyHash = bcrypt.hashSync('not-a-real-password', bcryptRounds);

  router.post('/register', async (req, res) => {
    const { full_name, email } = validateRegistration(req.body ?? {});
    if (repo.findUserByEmail(email)) throw new HttpError(409, 'An account with this email already exists.');
    const password_hash = await bcrypt.hash(req.body.password, bcryptRounds);
    let user;
    try {
      user = repo.createUser({ full_name, email, password_hash });
    } catch (error) {
      if (/UNIQUE constraint failed/.test(error.message)) throw new HttpError(409, 'An account with this email already exists.');
      throw error;
    }
    repo.log(user.user_id, null, 'registered');
    res.status(201).json({ user: publicUser(user), token: auth.signToken(user) });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = validateLogin(req.body ?? {});
    const user = repo.findUserByEmail(email);
    const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash);
    if (!user || !matches) throw new HttpError(401, 'Incorrect email or password.'); // same message for both cases
    if (user.account_status !== 'active') throw new HttpError(403, 'Your account is suspended. Contact an administrator.');
    repo.log(user.user_id, null, 'logged in');
    res.json({ user: publicUser(user), token: auth.signToken(user) });
  });

  router.get('/me', auth.requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
};
