import { findUserById } from '../services/auth.service.js';

export async function requireAuth(req, res, next) {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      return res.status(401).json({ error: '로그인이 필요합니다.' });
    }

    const user = await findUserById(userId);
    if (!user) {
      return res.status(401).json({ error: '세션이 만료되었거나 유효하지 않습니다.' });
    }

    req.user = user;
    req.userId = user.id;
    return next();
  } catch (err) {
    return next(err);
  }
}