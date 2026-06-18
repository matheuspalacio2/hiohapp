// backend/src/controllers/agendamentoController.js
import { query, transaction } from '../config/db.js';
import { enfileirarNotificacao } from '../services/whatsappService.js';

// GET /api/agendamentos
export const listar = async (req, res) => {
  try {
    const { data, semana_inicio, semana_fim, profissional_id, status } = req.query;

    let filtro = `WHERE ag.status != 'cancelado'`;
    const params = [];
    let i = 1;

    if (data) {
      filtro += ` AND DATE(ag.data_hora) = $${i++}`;
      params.push(data);
    } else if (semana_inicio && semana_fim) {
      filtro += ` AND ag.data_hora BETWEEN $${i++} AND $${i++}`;
      params.push(semana_inicio, semana_fim);
    } else {
      filtro += ` AND DATE(ag.data_hora) = date('now')`;
    }

    if (profissional_id) { filtro += ` AND ag.profissional_id = $${i++}`; params.push(profissional_id); }
    if (status)          { filtro += ` AND ag.status = $${i++}`;          params.push(status); }

    const { rows } = await query(
      `SELECT ag.*,
              c.nome      AS cliente_nome, c.whatsapp AS cliente_whatsapp,
              p.nome      AS profissional_nome,
              s.nome      AS servico_nome, s.duracao_min, s.valor AS servico_valor
       FROM agendamentos ag
       JOIN clientes      c ON c.id = ag.cliente_id
       JOIN profissionais p ON p.id = ag.profissional_id
       JOIN servicos      s ON s.id = ag.servico_id
       ${filtro}
       ORDER BY ag.data_hora`,
      params
    );

    res.json({ data: rows });
  } catch (err) {
    console.error('[Agendamentos] Erro ao listar:', err);
    res.status(500).json({ error: 'Erro ao buscar agendamentos.' });
  }
};

// GET /api/agendamentos/:id
export const buscar = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT ag.*, c.nome AS cliente_nome, p.nome AS profissional_nome, s.nome AS servico_nome
       FROM agendamentos ag
       JOIN clientes c ON c.id=ag.cliente_id
       JOIN profissionais p ON p.id=ag.profissional_id
       JOIN servicos s ON s.id=ag.servico_id
       WHERE ag.id=$1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Agendamento não encontrado.' });
    res.json({ data: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar agendamento.' });
  }
};

// POST /api/agendamentos
export const criar = async (req, res) => {
  try {
    const { cliente_id, profissional_id, servico_id, data_hora, observacoes, valor_cobrado } = req.body;

    if (!cliente_id || !profissional_id || !servico_id || !data_hora) {
      return res.status(422).json({ error: 'cliente_id, profissional_id, servico_id e data_hora são obrigatórios.' });
    }

    // Buscar duração do serviço
    const servico = await query('SELECT duracao_min, valor FROM servicos WHERE id=$1', [servico_id]);
    if (!servico.rows[0]) return res.status(404).json({ error: 'Serviço não encontrado.' });

    const duracao      = servico.rows[0].duracao_min;
    const dataHoraFim  = new Date(new Date(data_hora).getTime() + duracao * 60000).toISOString();

    // Verificar conflito de horário
    const conflito = await query(
      `SELECT id FROM agendamentos
       WHERE profissional_id=$1
         AND status NOT IN ('cancelado','finalizado')
         AND data_hora < $2 AND data_hora_fim > $3`,
      [profissional_id, dataHoraFim, data_hora]
    );
    if (conflito.rows.length) {
      return res.status(409).json({ error: 'Profissional já possui agendamento neste horário.' });
    }

    const { rows } = await query(
      `INSERT INTO agendamentos
         (cliente_id, profissional_id, servico_id, data_hora, data_hora_fim, observacoes, valor_cobrado, criado_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [cliente_id, profissional_id, servico_id, data_hora, dataHoraFim,
       observacoes||null, valor_cobrado||servico.rows[0].valor, req.usuario?.id||null]
    );

    // Enfileirar notificação WhatsApp
    await enfileirarNotificacao(rows[0].id).catch(e => console.warn('[WhatsApp] Erro ao enfileirar:', e.message));

    // Emitir evento WebSocket para painel admin
    req.app.get('io')?.to('admin').emit('novo_agendamento', rows[0]);

    res.status(201).json({ data: rows[0], message: 'Agendamento criado com sucesso.' });
  } catch (err) {
    console.error('[Agendamentos] Erro ao criar:', err);
    res.status(500).json({ error: 'Erro ao criar agendamento.' });
  }
};

// PATCH /api/agendamentos/:id/status
export const atualizarStatus = async (req, res) => {
  try {
    const validos = ['agendado','confirmado','em_atendimento','finalizado','cancelado'];
    const { status, forma_pagamento } = req.body;

    if (!validos.includes(status)) {
      return res.status(422).json({ error: `Status inválido. Use: ${validos.join(', ')}` });
    }

    await query(
      'UPDATE agendamentos SET status=$1, atualizado_em=datetime(\'now\') WHERE id=$2',
      [status, req.params.id]
    );
    const { rows } = await query('SELECT * FROM agendamentos WHERE id=$1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Agendamento não encontrado.' });

    // Finalizar atendimento e computar pontos
    if (status === 'finalizado') {
      await finalizarAtendimento(rows[0], forma_pagamento || 'dinheiro');
    }

    // Emitir para WebSocket
    const io = req.app.get('io');
    io?.to('admin').emit('agendamento_atualizado', { id: req.params.id, status });
    if (rows[0].profissional_id) {
      io?.to(`prof_${rows[0].profissional_id}`).emit('agendamento_atualizado', { id: req.params.id, status });
    }

    res.json({ data: rows[0], message: `Status atualizado para: ${status}` });
  } catch (err) {
    console.error('[Agendamentos] Erro ao atualizar status:', err);
    res.status(500).json({ error: 'Erro ao atualizar status.' });
  }
};

// PUT /api/agendamentos/:id
export const atualizar = async (req, res) => {
  try {
    const { data_hora, servico_id, profissional_id, observacoes, valor_cobrado } = req.body;
    await query(
      `UPDATE agendamentos SET
         data_hora=$1, servico_id=$2, profissional_id=$3,
         observacoes=$4, valor_cobrado=$5, atualizado_em=datetime('now')
       WHERE id=$6`,
      [data_hora, servico_id, profissional_id, observacoes, valor_cobrado, req.params.id]
    );
    const { rows } = await query('SELECT * FROM agendamentos WHERE id=$1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Agendamento não encontrado.' });
    res.json({ data: rows[0], message: 'Agendamento atualizado.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar agendamento.' });
  }
};

// DELETE /api/agendamentos/:id  → cancela
export const cancelar = async (req, res) => {
  try {
    await query("UPDATE agendamentos SET status='cancelado', atualizado_em=datetime('now') WHERE id=$1", [req.params.id]);
    res.json({ message: 'Agendamento cancelado.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao cancelar agendamento.' });
  }
};

// GET /api/agendamentos/horarios/disponiveis
export const horariosDisponiveis = async (req, res) => {
  try {
    const { profissional_id, data, duracao = 60 } = req.query;
    if (!profissional_id || !data) {
      return res.status(422).json({ error: 'profissional_id e data são obrigatórios.' });
    }

    const { rows: ocupados } = await query(
      `SELECT data_hora, data_hora_fim FROM agendamentos
       WHERE profissional_id=$1 AND DATE(data_hora)=$2
         AND status NOT IN ('cancelado','finalizado')`,
      [profissional_id, data]
    );

    const inicio = new Date(`${data}T08:00:00`).getTime();
    const fim    = new Date(`${data}T18:00:00`).getTime();
    const slot   = parseInt(duracao) * 60000;
    const disponiveis = [];

    for (let t = inicio; t + slot <= fim; t += 1800000) {
      const tFim = t + slot;
      const livre = !ocupados.some(oc => {
        const ocIn  = new Date(oc.data_hora).getTime();
        const ocOut = new Date(oc.data_hora_fim).getTime();
        return t < ocOut && tFim > ocIn;
      });
      if (livre) {
        disponiveis.push(new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
      }
    }

    res.json({ data: disponiveis });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar horários disponíveis.' });
  }
};

// ── Finalizar atendimento (privado) ──────────────────────
async function finalizarAtendimento(agendamento, formaPagamento) {
  await transaction(async (dbInstance) => {
    // Helper para executar queries no transaction
    const tQuery = (sql, params) => new Promise((resolve, reject) => {
      dbInstance.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve({ rows });
      });
    });
    
    // Buscar comissão do profissional
    const prof = await tQuery('SELECT comissao FROM profissionais WHERE id=$1', [agendamento.profissional_id]);
    const percComissao = parseFloat(prof.rows[0]?.comissao || 0) / 100;
    const valor        = parseFloat(agendamento.valor_cobrado || 0);
    const comissao     = parseFloat((valor * percComissao).toFixed(2));
    const pontos       = Math.floor(valor);

    // Registrar atendimento
    const at = await tQuery(
      `INSERT INTO atendimentos
         (agendamento_id,cliente_id,profissional_id,servico_id,valor,comissao_valor,pontos_gerados,forma_pagamento)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [agendamento.id, agendamento.cliente_id, agendamento.profissional_id,
       agendamento.servico_id, valor, comissao, pontos, formaPagamento]
    );
    
    // Buscar o último ID inserido
    const lastId = await new Promise((resolve, reject) => {
      dbInstance.get('SELECT last_insert_rowid() as id', (err, row) => {
        if (err) reject(err);
        else resolve(row.id);
      });
    });

    // Adicionar pontos ao cliente
    await tQuery(
      'UPDATE clientes SET pontos_fidelidade = pontos_fidelidade + $1, atualizado_em=datetime(\'now\') WHERE id=$2',
      [pontos, agendamento.cliente_id]
    );

    // Registrar entrada financeira
    await tQuery(
      `INSERT INTO transacoes (tipo, categoria_id, descricao, valor, atendimento_id)
       VALUES ('entrada', 1, $1, $2, $3)`,
      [`Serviço finalizado — agendamento ${agendamento.id}`, valor, lastId]
    );
  });
}
