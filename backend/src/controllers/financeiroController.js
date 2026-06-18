// backend/src/controllers/financeiroController.js
import { query } from '../config/db.js';

// GET /api/financeiro
export const resumo = async (req, res) => {
  try {
    const mesParam = parseInt(req.query.mes) || new Date().getMonth() + 1;
    const anoParam = parseInt(req.query.ano) || new Date().getFullYear();
    const mes = String(mesParam).padStart(2, '0');
    const ano = String(anoParam);
    
    // Buscar todas as transações do mês
    const { rows: transacoes } = await query(
      `SELECT t.*, cf.nome AS categoria_nome FROM transacoes t LEFT JOIN categorias_financeiro cf ON cf.id=t.categoria_id`
    );
    
    // Filtrar transações do mês
    const transacoesMes = transacoes.filter(t => {
      if (!t.data_transacao) return false;
      const data = new Date(t.data_transacao);
      return String(data.getMonth() + 1).padStart(2, '0') === mes && 
             String(data.getFullYear()) === ano;
    });
    
    // Calcular agregações
    const entradas = transacoesMes.filter(t => t.tipo === 'entrada');
    const saidas = transacoesMes.filter(t => t.tipo === 'saida');
    const totalEntradas = entradas.reduce((sum, t) => sum + parseFloat(t.valor || 0), 0);
    const totalSaidas = saidas.reduce((sum, t) => sum + parseFloat(t.valor || 0), 0);
    
    // Por dia
    const porDiaMap = {};
    transacoesMes.forEach(t => {
      const dia = t.data_transacao;
      if (!porDiaMap[dia]) porDiaMap[dia] = { dia, entradas: 0, saidas: 0 };
      if (t.tipo === 'entrada') {
        porDiaMap[dia].entradas += parseFloat(t.valor || 0);
      } else {
        porDiaMap[dia].saidas += parseFloat(t.valor || 0);
      }
    });
    const porDia = Object.values(porDiaMap).sort((a, b) => a.dia.localeCompare(b.dia));
    
    // Por categoria
    const porCategoriaMap = {};
    transacoesMes.forEach(t => {
      const key = `${t.categoria_nome || 'Outros'}-${t.tipo}`;
      if (!porCategoriaMap[key]) {
        porCategoriaMap[key] = { categoria: t.categoria_nome || 'Outros', tipo: t.tipo, total: 0 };
      }
      porCategoriaMap[key].total += parseFloat(t.valor || 0);
    });
    const porCategoria = Object.values(porCategoriaMap).sort((a, b) => b.total - a.total);
    
    const fat = totalEntradas;
    const desp = totalSaidas;

    res.json({
      data: {
        faturamento:  fat,
        despesas:     desp,
        lucro:        parseFloat((fat - desp).toFixed(2)),
        margem:       fat > 0 ? parseFloat(((fat - desp) / fat * 100).toFixed(1)) : 0,
        por_dia:      porDia,
        por_categoria: porCategoria,
      }
    });
  } catch (err) {
    console.error('[Financeiro] Erro:', err);
    res.status(500).json({ error: 'Erro ao carregar financeiro.' });
  }
};

// GET /api/financeiro/entradas
export const entradas = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT t.*, cf.nome AS categoria_nome
       FROM transacoes t
       LEFT JOIN categorias_financeiro cf ON cf.id=t.categoria_id
       WHERE t.tipo='entrada'
       ORDER BY t.data_transacao DESC LIMIT 50`
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar entradas.' });
  }
};

// GET /api/financeiro/saidas
export const saidas = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT t.*, cf.nome AS categoria_nome
       FROM transacoes t
       LEFT JOIN categorias_financeiro cf ON cf.id=t.categoria_id
       WHERE t.tipo='saida'
       ORDER BY t.data_transacao DESC LIMIT 50`
    );
    res.json({ data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar saídas.' });
  }
};

// POST /api/financeiro
export const criar = async (req, res) => {
  try {
    const { tipo, categoria_id, descricao, valor, data_transacao } = req.body;
    if (!tipo || !descricao || !valor) {
      return res.status(422).json({ error: 'tipo, descricao e valor são obrigatórios.' });
    }
    const { rows } = await query(
      'INSERT INTO transacoes (tipo,categoria_id,descricao,valor,data_transacao) VALUES ($1,$2,$3,$4,$5)',
      [tipo, categoria_id||null, descricao, valor, data_transacao||new Date().toISOString().split('T')[0]]
    );
    res.status(201).json({ data: rows[0], message: 'Transação registrada.' });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao registrar transação.' });
  }
};

// DELETE /api/financeiro/:id
export const excluir = async (req, res) => {
  await query('DELETE FROM transacoes WHERE id=$1', [req.params.id]);
  res.json({ message: 'Transação removida.' });
};
