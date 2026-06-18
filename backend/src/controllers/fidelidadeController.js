// backend/src/controllers/fidelidadeController.js
import { query, transaction } from '../config/db.js';

export const ranking = async (req, res) => {
  const [clientes, recompensas] = await Promise.all([
    query(`SELECT id, nome, whatsapp, pontos_fidelidade FROM clientes
           WHERE ativo=1 ORDER BY pontos_fidelidade DESC LIMIT 20`),
    query(`SELECT * FROM recompensas WHERE ativo=1 ORDER BY pontos`)
  ]);
  res.json({ clientes: clientes.rows, recompensas: recompensas.rows });
};

export const resgatar = async (req, res) => {
  try {
    const { cliente_id, recompensa_id } = req.body;
    if (!cliente_id || !recompensa_id) {
      return res.status(422).json({ error: 'cliente_id e recompensa_id são obrigatórios.' });
    }

    await transaction(async (dbInstance) => {
      // Helper para executar queries no transaction
      const tQuery = (sql, params) => new Promise((resolve, reject) => {
        dbInstance.all(sql, params, (err, rows) => {
          if (err) reject(err);
          else resolve({ rows });
        });
      });
      
      const [cliente, recompensa] = await Promise.all([
        tQuery('SELECT id, nome, pontos_fidelidade FROM clientes WHERE id=$1 AND ativo=1', [cliente_id]),
        tQuery('SELECT * FROM recompensas WHERE id=$1 AND ativo=1', [recompensa_id])
      ]);

      if (!cliente.rows[0]) throw new Error('Cliente não encontrado.');
      if (!recompensa.rows[0]) throw new Error('Recompensa não encontrada.');

      const pontos = recompensa.rows[0].pontos;
      if (cliente.rows[0].pontos_fidelidade < pontos) {
        throw new Error(`Pontos insuficientes. Necessário: ${pontos}, disponível: ${cliente.rows[0].pontos_fidelidade}`);
      }

      await tQuery(
        'UPDATE clientes SET pontos_fidelidade = pontos_fidelidade - $1, atualizado_em=datetime(\'now\') WHERE id=$2',
        [pontos, cliente_id]
      );
      await tQuery(
        'INSERT INTO resgates (cliente_id, recompensa_id, pontos_usados) VALUES ($1,$2,$3)',
        [cliente_id, recompensa_id, pontos]
      );
    });

    res.json({ message: 'Resgate realizado com sucesso!' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

export const historico = async (req, res) => {
  const { rows } = await query(
    `SELECT r.*, rw.nome AS recompensa_nome, c.nome AS cliente_nome
     FROM resgates r
     JOIN recompensas rw ON rw.id=r.recompensa_id
     JOIN clientes c ON c.id=r.cliente_id
     ORDER BY r.resgatado_em DESC LIMIT 30`
  );
  res.json({ data: rows });
};
