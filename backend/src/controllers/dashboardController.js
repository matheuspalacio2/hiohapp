// backend/src/controllers/dashboardController.js
import { query } from '../config/db.js';

// GET /api/dashboard
export const index = async (req, res) => {
  try {
    const hoje = new Date().toISOString().split('T')[0];
    const mesAtual = String(new Date().getMonth() + 1).padStart(2, '0');
    const anoAtual = new Date().getFullYear();

    const [
      agendamentosHoje,
      faturamentoDia,
      faturamentoMes,
      despesasMes,
      clientesAtivos,
      emAtendimento,
      servicosTop,
      aniversariantes,
      proximosAtendimentos
    ] = await Promise.all([
      query(`SELECT COUNT(*) AS count FROM agendamentos WHERE DATE(data_hora)=$1 AND status!='cancelado'`, [hoje]),
      query(`SELECT COALESCE(SUM(valor),0) AS total FROM transacoes WHERE tipo='entrada' AND data_transacao=$1`, [hoje]),
      query(`SELECT COALESCE(SUM(valor),0) AS total FROM transacoes WHERE tipo='entrada'
             AND strftime('%m', data_transacao)=$1 AND strftime('%Y', data_transacao)=$2`, [mesAtual, String(anoAtual)]),
      query(`SELECT COALESCE(SUM(valor),0) AS total FROM transacoes WHERE tipo='saida'
             AND strftime('%m', data_transacao)=$1 AND strftime('%Y', data_transacao)=$2`, [mesAtual, String(anoAtual)]),
      query(`SELECT COUNT(*) AS count FROM clientes WHERE ativo=1`),
      query(`SELECT COUNT(*) AS count FROM agendamentos WHERE DATE(data_hora)=$1 AND status='em_atendimento'`, [hoje]),
      query(`SELECT s.nome, COUNT(at.id) AS total, COALESCE(SUM(at.valor),0) AS receita
             FROM atendimentos at JOIN servicos s ON s.id=at.servico_id
             WHERE strftime('%m', at.finalizado_em)=$1 AND strftime('%Y', at.finalizado_em)=$2
             GROUP BY s.nome ORDER BY total DESC LIMIT 5`, [mesAtual, String(anoAtual)]),
      query(`SELECT nome, data_nascimento, whatsapp FROM clientes
             WHERE ativo=1 AND strftime('%m', data_nascimento)=$1
             ORDER BY strftime('%d', data_nascimento) LIMIT 5`, [mesAtual]),
      query(`SELECT ag.data_hora, ag.status,
                    c.nome AS cliente, p.nome AS profissional, s.nome AS servico
             FROM agendamentos ag
             JOIN clientes c ON c.id=ag.cliente_id
             JOIN profissionais p ON p.id=ag.profissional_id
             JOIN servicos s ON s.id=ag.servico_id
             WHERE DATE(ag.data_hora)=$1 AND ag.status NOT IN ('cancelado','finalizado')
             ORDER BY ag.data_hora LIMIT 10`, [hoje])
    ]);

    const fatMes  = parseFloat(faturamentoMes.rows[0].total);
    const despMes = parseFloat(despesasMes.rows[0].total);

    res.json({
      data: {
        agendamentos_hoje:     parseInt(agendamentosHoje.rows[0].count),
        faturamento_dia:       parseFloat(faturamentoDia.rows[0].total),
        faturamento_mes:       fatMes,
        despesas_mes:          despMes,
        lucro_mes:             parseFloat((fatMes - despMes).toFixed(2)),
        clientes_ativos:       parseInt(clientesAtivos.rows[0].count),
        em_atendimento:        parseInt(emAtendimento.rows[0].count),
        servicos_top:          servicosTop.rows,
        aniversariantes:       aniversariantes.rows,
        proximos_atendimentos: proximosAtendimentos.rows,
      }
    });
  } catch (err) {
    console.error('[Dashboard] Erro:', err);
    res.status(500).json({ error: 'Erro ao carregar dashboard.' });
  }
};
