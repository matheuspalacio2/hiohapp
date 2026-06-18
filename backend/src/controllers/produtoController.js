// backend/src/controllers/produtoController.js
import { query } from '../config/db.js';

export const listar = async (req, res) => {
  const { busca = '' } = req.query;
  const sql = busca
    ? `SELECT * FROM produtos WHERE ativo=1 AND (nome LIKE $1 OR categoria LIKE $1 OR fornecedor LIKE $1) ORDER BY nome`
    : `SELECT * FROM produtos WHERE ativo=1 ORDER BY categoria, nome`;
  const { rows } = await query(sql, busca ? [`%${busca}%`] : []);
  res.json({ data: rows });
};

export const buscar = async (req, res) => {
  const { rows } = await query('SELECT * FROM produtos WHERE id=$1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Produto não encontrado.' });
  res.json({ data: rows[0] });
};

export const criar = async (req, res) => {
  const { nome, categoria, fornecedor, quantidade, estoque_minimo, valor_compra, valor_venda } = req.body;
  if (!nome) return res.status(422).json({ error: 'Nome é obrigatório.' });
  const { rows } = await query(
    `INSERT INTO produtos (nome,categoria,fornecedor,quantidade,estoque_minimo,valor_compra,valor_venda)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [nome, categoria||null, fornecedor||null, quantidade||0, estoque_minimo||5, valor_compra||0, valor_venda||0]
  );
  res.status(201).json({ data: rows[0], message: 'Produto cadastrado.' });
};

export const atualizar = async (req, res) => {
  const { nome, categoria, fornecedor, quantidade, estoque_minimo, valor_compra, valor_venda } = req.body;
  await query(
    `UPDATE produtos SET nome=$1,categoria=$2,fornecedor=$3,quantidade=$4,
       estoque_minimo=$5,valor_compra=$6,valor_venda=$7,atualizado_em=datetime('now')
     WHERE id=$8`,
    [nome, categoria, fornecedor, quantidade, estoque_minimo, valor_compra, valor_venda, req.params.id]
  );
  const { rows } = await query('SELECT * FROM produtos WHERE id=$1', [req.params.id]);
  res.json({ data: rows[0], message: 'Produto atualizado.' });
};

export const excluir = async (req, res) => {
  await query('UPDATE produtos SET ativo=0, atualizado_em=datetime(\'now\') WHERE id=$1', [req.params.id]);
  res.json({ message: 'Produto removido.' });
};

export const estoqueBaixo = async (req, res) => {
  const { rows } = await query('SELECT * FROM produtos WHERE ativo=1 AND quantidade <= estoque_minimo ORDER BY quantidade');
  res.json({ data: rows });
};
