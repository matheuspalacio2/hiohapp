// backend/src/controllers/authController.js
import bcrypt from 'bcryptjs';
import jwt    from 'jsonwebtoken';
import { query } from '../config/db.js';

// POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { email, senha } = req.body;
    if (!email || !senha) {
      return res.status(422).json({ error: 'E-mail e senha são obrigatórios.' });
    }

    const { rows } = await query(
      'SELECT * FROM usuarios WHERE email = $1 AND ativo = 1',
      [email.toLowerCase().trim()]
    );

    const usuario = rows[0];
    if (!usuario) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaCorreta) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    }

    const token = jwt.sign(
      { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil },
      process.env.JWT_SECRET || 'hioapp_secret',
      { expiresIn: process.env.JWT_EXPIRES || '7d' }
    );

    const { senha_hash, ...usuarioSeguro } = usuario;
    res.json({ token, usuario: usuarioSeguro });

  } catch (err) {
    console.error('[Auth] Erro no login:', err);
    res.status(500).json({ error: 'Erro interno ao fazer login.' });
  }
};

// POST /api/auth/registrar (admin cria outros usuários)
export const registrar = async (req, res) => {
  try {
    const { nome, email, senha, perfil } = req.body;
    if (!nome || !email || !senha || !perfil) {
      return res.status(422).json({ error: 'Todos os campos são obrigatórios.' });
    }

    const existe = await query('SELECT id FROM usuarios WHERE email = $1', [email]);
    if (existe.rows.length) {
      return res.status(409).json({ error: 'E-mail já cadastrado.' });
    }

    const hash = await bcrypt.hash(senha, 10);
    await query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil)
       VALUES ($1, $2, $3, $4)`,
      [nome, email.toLowerCase(), hash, perfil]
    );
    // Obter o usuário inserido
    const { rows } = await query('SELECT * FROM usuarios WHERE email = $1', [email.toLowerCase()]);

    res.status(201).json({ usuario: rows[0], message: 'Usuário criado com sucesso.' });

  } catch (err) {
    console.error('[Auth] Erro ao registrar:', err);
    res.status(500).json({ error: 'Erro interno ao registrar usuário.' });
  }
};

// GET /api/auth/me
export const me = async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT id, nome, email, perfil, criado_em FROM usuarios WHERE id = $1',
      [req.usuario.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json({ usuario: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno.' });
  }
};
