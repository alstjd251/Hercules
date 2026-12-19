import { Router } from 'express';
import {
  findUserById,
  registerUser,
  verifyCredentials,
} from '../services/auth.service.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const { username, password, nickname } = req.body || {};
    if (!username || String(username).trim().length < 3) {
      return res.status(400).json({ error: '아이디는 3자 이상이어야 합니다.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: '비밀번호는 6자 이상이어야 합니다.' });
    }

    const user = await registerUser({ username, password, nickname });

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      return res.status(201).json({ user });
    });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: '아이디와 비밀번호를 입력하세요.' });
    }

    const user = await verifyCredentials(username, password);
    if (!user) {
      return res.status(401).json({ error: '아이디 또는 비밀번호가 올바르지 않습니다.' });
    }

    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      return res.json({ user });
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res, next) => {
  if (!req.session) {
    res.clearCookie('heracles.sid');
    return res.json({ ok: true });
  }
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('heracles.sid');
    return res.json({ ok: true });
  });
});

router.get('/me', async (req, res, next) => {
  try {
    const user = await findUserById(req.session?.userId);
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

export default router;