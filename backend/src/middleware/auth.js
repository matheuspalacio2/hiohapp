// backend/src/middleware/auth.js
import jwt from 'jsonwebtoken';

export const autenticar = (req, res, next) => {
  const header = req.headers.authorization || req.headers['x-auth-token'] || '';
  const token  = header.replace('Bearer ', '').trim();

  if (!token) {
    return res.status(401).json({ error: 'Token de acesso não informado.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'hioapp_secret');
    req.usuario   = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado.' });
  }
};

export const requerPerfil = (...perfis) => (req, res, next) => {
  if (!perfis.includes(req.usuario?.perfil)) {
    return res.status(403).json({ error: 'Acesso negado para este perfil.' });
  }
  next();
};
