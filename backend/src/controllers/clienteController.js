// backend/src/controllers/clienteController.js
import { query, transaction } from '../config/db.js';

// GET /api/clientes
export const listar = async (req, res) => {
  try {
    const { busca = '', pagina = 1, por = 20 } = req.query;
    const offset = (parseInt(pagina) - 1) * parseInt(por);

    let sql, params;
    if (busca) {
      sql = `SELECT * FROM clientes
             WHERE ativo = 1
               AND (nome LIKE $1 OR cpf LIKE $1 OR telefone LIKE $1 OR email LIKE $1)
             ORDER BY nome LIMIT $2 OFFSET $3`;
      params = [`%${busca}%`, por, offset];
    } else {
      sql    = `SELECT * FROM clientes WHERE ativo = 1 ORDER BY nome LIMIT $1 OFFSET $2`;
      params = [por, offset];
    }

    const [resultado, total] = await Promise.all([
      query(sql, params),
      query(`SELECT COUNT(*) AS count FROM clientes WHERE ativo = 1${busca ? " AND (nome LIKE $1 OR cpf LIKE $1)" : ''}`,
            busca ? [`%${busca}%`] : [])
    ]);

    res.json({
      data: resultado.rows,
      meta: { total: parseInt(total.rows[0].count), pagina: parseInt(pagina), por_pagina: parseInt(por) }
    });
  } catch (err) {
    console.error('[Clientes] Erro ao listar:', err);
    res.status(500).json({ error: 'Erro ao buscar clientes.' });
  }
};

// GET /api/clientes/:id
export const buscar = async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM clientes WHERE id = $1 AND ativo = 1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Cliente não encontrado.' });

    const historico = await query(
      `SELECT ag.data_hora, ag.status,
              s.nome AS servico, s.valor,
              p.nome AS profissional,
              at.pontos_gerados, at.forma_pagamento
       FROM agendamentos ag
       JOIN servicos      s  ON s.id = ag.servico_id
       JOIN profissionais p  ON p.id = ag.profissional_id
       LEFT JOIN atendimentos at ON at.agendamento_id = ag.id
       WHERE ag.cliente_id = $1
       ORDER BY ag.data_hora DESC LIMIT 20`,
      [req.params.id]
    );

    res.json({ data: rows[0], historico: historico.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar cliente.' });
  }
};

// POST /api/clientes
export const criar = async (req, res) => {
  try {
    const { nome, cpf, telefone, whatsapp, email, data_nascimento, endereco, observacoes } = req.body;
    if (!nome) return res.status(422).json({ error: 'Nome é obrigatório.' });

    if (cpf) {
      const existe = await query('SELECT id FROM clientes WHERE cpf = $1 AND ativo = 1', [cpf]);
      if (existe.rows.length) return res.status(409).json({ error: 'CPF já cadastrado.' });
    }

    const { rows } = await query(
      `INSERT INTO clientes (nome, cpf, telefone, whatsapp, email, data_nascimento, endereco, observacoes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [nome, cpf||null, telefone||null, whatsapp||null, email||null, data_nascimento||null, endereco||null, observacoes||null]
    );

    res.status(201).json({ data: rows[0], message: 'Cliente cadastrado com sucesso.' });
  } catch (err) {
    console.error('[Clientes] Erro ao criar:', err);
    res.status(500).json({ error: 'Erro ao cadastrar cliente.' });
  }
};

// PUT /api/clientes/:id
export const atualizar = async (req, res) => {
  try {
    const { nome, cpf, telefone, whatsapp, email, data_nascimento, endereco, observacoes } = req.body;
    await query(
      `UPDATE clientes SET
         nome=$1, cpf=$2, telefone=$3, whatsapp=$4, email=$5,
         data_nascimento=$6, endereco=$7, observacoes=$8, atualizado_em=datetime('now')
       WHERE id=$9 AND ativo=1`,
      [nome, cpf||null, telefone||null, whatsapp||null, email||null, data_nascimento||null, endereco||null, observacoes||null, req.params.id]
    );
    const { rows } = await query('SELECT * FROM clientes WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Cliente não encontrado.' });
    res.json({ data: rows[0], message: 'Cliente atualizado.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar cliente.' });
  }
};

// DELETE /api/clientes/:id
export const excluir = async (req, res) => {
  try {
    await query('UPDATE clientes SET ativo=0, atualizado_em=datetime(\'now\') WHERE id=$1', [req.params.id]);
    res.json({ message: 'Cliente removido.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao remover cliente.' });
  }
};

// GET /api/clientes/especiais/aniversariantes
export const aniversariantes = async (req, res) => {
  try {
    const mes = String(parseInt(req.query.mes) || new Date().getMonth() + 1).padStart(2, '0');
    const { rows } = await query(
      `SELECT id, nome, data_nascimento, whatsapp, telefone
       FROM clientes WHERE ativo=1
         AND strftime('%m', data_nascimento)=$1
       ORDER BY strftime('%d', data_nascimento)`,
      [mes]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar aniversariantes.' });
  }
};

// GET /api/clientes/especiais/frequentes
export const maisFrequentes = async (req, res) => {
  try {
    const limite = parseInt(req.query.limite) || 10;
    const { rows } = await query(
      `SELECT c.id, c.nome, c.whatsapp, c.pontos_fidelidade,
              COUNT(at.id)         AS total_visitas,
              COALESCE(SUM(at.valor),0) AS total_gasto
       FROM clientes c
       LEFT JOIN atendimentos at ON at.cliente_id = c.id
       WHERE c.ativo = 1
       GROUP BY c.id, c.nome, c.whatsapp, c.pontos_fidelidade
       ORDER BY total_visitas DESC LIMIT $1`,
      [limite]
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar clientes frequentes.' });
  }
};
