// backend/src/controllers/profissionalController.js
import { query } from '../config/db.js';
import bcrypt from 'bcryptjs';

// Função para gerar senha aleatória
const gerarSenhaAleatoria = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
  let senha = '';
  for (let i = 0; i < 8; i++) {
    senha += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return senha;
};

export const listar = async (req, res) => {
  const hoje = new Date().toISOString().split('T')[0];
  const mesAtual = String(new Date().getMonth() + 1).padStart(2, '0');
  const anoAtual = new Date().getFullYear();
  
  // Buscar todos os profissionais
  const { rows: profissionais } = await query('SELECT * FROM profissionais WHERE ativo = 1 ORDER BY nome');
  
  // Buscar agendamentos e atendimentos para calcular métricas
  const { rows: agendamentos } = await query('SELECT * FROM agendamentos WHERE status != \'cancelado\'');
  const { rows: atendimentos } = await query('SELECT * FROM atendimentos');
  
  // Adicionar métricas aos profissionais
  const profissionaisComMetricas = profissionais.map(p => {
    // Atendimentos hoje
    const atendimentosHoje = agendamentos.filter(ag => 
      ag.profissional_id === p.id && 
      ag.data_hora && 
      ag.data_hora.split('T')[0] === hoje
    ).length;
    
    // Atendimentos no mês
    const atendimentosMes = agendamentos.filter(ag => {
      if (ag.profissional_id !== p.id || !ag.data_hora) return false;
      const data = new Date(ag.data_hora);
      return String(data.getMonth() + 1).padStart(2, '0') === mesAtual &&
             data.getFullYear() === anoAtual;
    }).length;
    
    // Faturamento do mês
    const faturamentoMes = atendimentos
      .filter(at => {
        if (at.profissional_id !== p.id || !at.finalizado_em) return false;
        const data = new Date(at.finalizado_em);
        return String(data.getMonth() + 1).padStart(2, '0') === mesAtual &&
               data.getFullYear() === anoAtual;
      })
      .reduce((sum, at) => sum + parseFloat(at.valor || 0), 0);
    
    return {
      ...p,
      atendimentos_hoje: atendimentosHoje,
      atendimentos_mes: atendimentosMes,
      faturamento_mes: faturamentoMes
    };
  });
  
  res.json({ data: profissionaisComMetricas });
};

export const buscar = async (req, res) => {
  const { rows } = await query('SELECT * FROM profissionais WHERE id = $1 AND ativo = 1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Profissional não encontrado.' });

  const hoje = new Date().toISOString().split('T')[0];
  const agenda = await query(
    `SELECT ag.data_hora, ag.status, c.nome AS cliente, s.nome AS servico
     FROM agendamentos ag
     JOIN clientes c ON c.id = ag.cliente_id
     JOIN servicos s ON s.id = ag.servico_id
     WHERE ag.profissional_id = $1 AND DATE(ag.data_hora) = $2
       AND ag.status != 'cancelado'
     ORDER BY ag.data_hora`,
    [req.params.id, hoje]
  );

  res.json({ data: rows[0], agenda_hoje: agenda.rows });
};

export const criar = async (req, res) => {
  const { nome, especialidade, telefone, email, comissao } = req.body;
  if (!nome) return res.status(422).json({ error: 'Nome é obrigatório.' });
  if (!email) return res.status(422).json({ error: 'E-mail é obrigatório para criar conta de acesso.' });
  
  // Verificar se e-mail já existe em usuarios
  const existeEmail = await query('SELECT id FROM usuarios WHERE email = $1', [email.toLowerCase()]);
  if (existeEmail.rows.length) {
    return res.status(409).json({ error: 'Este e-mail já está cadastrado no sistema.' });
  }
  
  // Gerar senha aleatória
  const senhaAleatoria = gerarSenhaAleatoria();
  const hashSenha = await bcrypt.hash(senhaAleatoria, 10);
  
  // Criar usuário
  await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ($1, $2, $3, $4)`,
    [nome, email.toLowerCase(), hashSenha, 'profissional']
  );
  
  // Obter o usuário criado
  const { rows: usuarioCriado } = await query('SELECT * FROM usuarios WHERE email = $1', [email.toLowerCase()]);
  
  // Criar profissional com o usuario_id
  await query(
    'INSERT INTO profissionais (nome, especialidade, telefone, email, comissao, usuario_id) VALUES ($1, $2, $3, $4, $5, $6)',
    [nome, especialidade || null, telefone || null, email.toLowerCase(), comissao || 0, usuarioCriado[0].id]
  );
  
  // Obter profissional criado
  const { rows } = await query('SELECT * FROM profissionais WHERE usuario_id = $1', [usuarioCriado[0].id]);
  
  res.status(201).json({ 
    data: rows[0], 
    message: 'Profissional cadastrado.',
    senha_gerada: senhaAleatoria // Retornar a senha para exibir no frontend
  });
};

export const atualizar = async (req, res) => {
  const { nome, especialidade, telefone, email, comissao } = req.body;
  await query(
    'UPDATE profissionais SET nome = $1, especialidade = $2, telefone = $3, email = $4, comissao = $5, atualizado_em = datetime(\'now\') WHERE id = $6',
    [nome, especialidade, telefone, email, comissao, req.params.id]
  );
  const { rows } = await query('SELECT * FROM profissionais WHERE id = $1', [req.params.id]);
  res.json({ data: rows[0], message: 'Profissional atualizado.' });
};

export const excluir = async (req, res) => {
  await query('UPDATE profissionais SET ativo = 0, atualizado_em = datetime(\'now\') WHERE id = $1', [req.params.id]);
  res.json({ message: 'Profissional removido.' });
};
