// backend/src/controllers/servicoController.js
import { query } from '../config/db.js';

export const listar = async (req, res) => {
  const { rows } = await query('SELECT * FROM servicos WHERE ativo=1 ORDER BY categoria, nome');
  res.json({ data: rows });
};
export const buscar = async (req, res) => {
  const { rows } = await query('SELECT * FROM servicos WHERE id=$1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Serviço não encontrado.' });
  res.json({ data: rows[0] });
};
export const criar = async (req, res) => {
  const { nome, descricao, valor, duracao_min, categoria } = req.body;
  if (!nome || !valor || !duracao_min) return res.status(422).json({ error: 'nome, valor e duracao_min são obrigatórios.' });
  const { rows } = await query(
    'INSERT INTO servicos (nome,descricao,valor,duracao_min,categoria) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [nome, descricao||null, valor, duracao_min, categoria||null]
  );
  res.status(201).json({ data: rows[0], message: 'Serviço criado.' });
};
export const atualizar = async (req, res) => {
  const { nome, descricao, valor, duracao_min, categoria } = req.body;
  await query(
    'UPDATE servicos SET nome=$1,descricao=$2,valor=$3,duracao_min=$4,categoria=$5 WHERE id=$6',
    [nome, descricao, valor, duracao_min, categoria, req.params.id]
  );
  const { rows } = await query('SELECT * FROM servicos WHERE id=$1', [req.params.id]);
  res.json({ data: rows[0], message: 'Serviço atualizado.' });
};
export const excluir = async (req, res) => {
  await query('UPDATE servicos SET ativo=0 WHERE id=$1', [req.params.id]);
  res.json({ message: 'Serviço removido.' });
};
