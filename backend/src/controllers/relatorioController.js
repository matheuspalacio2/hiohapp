// backend/src/controllers/relatorioController.js
import { query } from '../config/db.js';

export const clientes = async (req, res) => {
  try {
    const mesParam = parseInt(req.query.mes) || new Date().getMonth() + 1;
    const anoParam = parseInt(req.query.ano) || new Date().getFullYear();
    const mes = String(mesParam).padStart(2, '0');
    const ano = String(anoParam);
    
    // Buscar dados
    const [clientesList, atendimentosList] = await Promise.all([
      query(`SELECT * FROM clientes WHERE ativo=1`),
      query(`SELECT * FROM atendimentos`)
    ]);
    
    // Calcular frequentes
    const frequentesMap = {};
    clientesList.rows.forEach(c => {
      const atendimentosCliente = atendimentosList.rows.filter(at => at.cliente_id === c.id);
      frequentesMap[c.id] = {
        nome: c.nome,
        whatsapp: c.whatsapp,
        pontos_fidelidade: c.pontos_fidelidade,
        visitas: atendimentosCliente.length,
        total_gasto: atendimentosCliente.reduce((sum, at) => sum + parseFloat(at.valor || 0), 0)
      };
    });
    const frequentes = Object.values(frequentesMap)
      .sort((a, b) => b.visitas - a.visitas)
      .slice(0, 10);
    
    // Aniversariantes
    const aniversariantes = clientesList.rows.filter(c => {
      if (!c.data_nascimento) return false;
      const data = new Date(c.data_nascimento);
      return String(data.getMonth() + 1).padStart(2, '0') === mes;
    }).sort((a, b) => {
      const diaA = new Date(a.data_nascimento).getDate();
      const diaB = new Date(b.data_nascimento).getDate();
      return diaA - diaB;
    });
    
    // Novos no mês
    const novosNoMes = clientesList.rows.filter(c => {
      if (!c.criado_em) return false;
      const data = new Date(c.criado_em);
      return String(data.getMonth() + 1).padStart(2, '0') === mes &&
             String(data.getFullYear()) === ano;
    }).length;

    res.json({
      frequentes,
      aniversariantes,
      novos_no_mes: novosNoMes,
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao gerar relatório de clientes.' });
  }
};

export const financeiro = async (req, res) => {
  try {
    const mesParam = parseInt(req.query.mes) || new Date().getMonth() + 1;
    const anoParam = parseInt(req.query.ano) || new Date().getFullYear();
    const mes = String(mesParam).padStart(2, '0');
    const ano = String(anoParam);
    
    // Buscar dados
    const [transacoes, atendimentos, profissionais] = await Promise.all([
      query(`SELECT * FROM transacoes`),
      query(`SELECT * FROM atendimentos`),
      query(`SELECT * FROM profissionais WHERE ativo=1`)
    ]);
    
    // Filtrar transações do mês
    const transacoesMes = transacoes.rows.filter(t => {
      if (!t.data_transacao) return false;
      const data = new Date(t.data_transacao);
      return String(data.getMonth() + 1).padStart(2, '0') === mes &&
             String(data.getFullYear()) === ano;
    });
    
    const faturamento = transacoesMes
      .filter(t => t.tipo === 'entrada')
      .reduce((sum, t) => sum + parseFloat(t.valor || 0), 0);
    const despesas = transacoesMes
      .filter(t => t.tipo === 'saida')
      .reduce((sum, t) => sum + parseFloat(t.valor || 0), 0);
    
    // Ticket médio
    const atendimentosMes = atendimentos.rows.filter(at => {
      if (!at.finalizado_em) return false;
      const data = new Date(at.finalizado_em);
      return String(data.getMonth() + 1).padStart(2, '0') === mes &&
             String(data.getFullYear()) === ano;
    });
    const ticketMedio = atendimentosMes.length > 0
      ? atendimentosMes.reduce((sum, at) => sum + parseFloat(at.valor || 0), 0) / atendimentosMes.length
      : 0;
    
    // Por profissional
    const porProfissional = profissionais.rows.map(p => {
      const atendimentosProf = atendimentosMes.filter(at => at.profissional_id === p.id);
      return {
        nome: p.nome,
        atendimentos: atendimentosProf.length,
        faturamento: atendimentosProf.reduce((sum, at) => sum + parseFloat(at.valor || 0), 0),
        comissao: atendimentosProf.reduce((sum, at) => sum + parseFloat(at.comissao_valor || 0), 0)
      };
    }).sort((a, b) => b.faturamento - a.faturamento);

    res.json({
      faturamento,
      despesas,
      lucro: parseFloat((faturamento - despesas).toFixed(2)),
      ticket_medio: parseFloat(ticketMedio.toFixed(2)),
      por_profissional: porProfissional,
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao gerar relatório financeiro.' });
  }
};

export const servicos = async (req, res) => {
  try {
    const mesParam = parseInt(req.query.mes) || new Date().getMonth() + 1;
    const anoParam = parseInt(req.query.ano) || new Date().getFullYear();
    const mes = String(mesParam).padStart(2, '0');
    const ano = String(anoParam);
    
    // Buscar dados
    const [servicosList, atendimentosList] = await Promise.all([
      query(`SELECT * FROM servicos WHERE ativo=1`),
      query(`SELECT * FROM atendimentos`)
    ]);
    
    // Filtrar atendimentos do mês
    const atendimentosMes = atendimentosList.rows.filter(at => {
      if (!at.finalizado_em) return false;
      const data = new Date(at.finalizado_em);
      return String(data.getMonth() + 1).padStart(2, '0') === mes &&
             String(data.getFullYear()) === ano;
    });
    
    // Calcular por serviço
    const data = servicosList.rows.map(s => {
      const atendimentosServico = atendimentosMes.filter(at => at.servico_id === s.id);
      return {
        nome: s.nome,
        categoria: s.categoria,
        valor_tabela: s.valor,
        total_realizados: atendimentosServico.length,
        receita_total: atendimentosServico.reduce((sum, at) => sum + parseFloat(at.valor || 0), 0)
      };
    }).sort((a, b) => b.total_realizados - a.total_realizados);

    res.json({ data });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao gerar relatório de serviços.' });
  }
};
