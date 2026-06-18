// backend/src/routes/index.js
import { Router } from 'express';
import { autenticar, requerPerfil } from '../middleware/auth.js';

import * as auth         from '../controllers/authController.js';
import * as dashboard    from '../controllers/dashboardController.js';
import * as clientes     from '../controllers/clienteController.js';
import * as agendamentos from '../controllers/agendamentoController.js';
import * as servicos     from '../controllers/servicoController.js';
import * as profissionais from '../controllers/profissionalController.js';
import * as financeiro   from '../controllers/financeiroController.js';
import * as produtos     from '../controllers/produtoController.js';
import * as fidelidade   from '../controllers/fidelidadeController.js';
import * as relatorios   from '../controllers/relatorioController.js';

const router = Router();

// ── Auth (público) ─────────────────────────────────────────
router.post('/auth/login',     auth.login);
router.post('/auth/registrar', auth.registrar);
router.get ('/auth/me',        autenticar, auth.me);

// ── A partir daqui todas rotas exigem autenticação ─────────
router.use(autenticar);

// Dashboard
router.get('/dashboard', dashboard.index);

// Clientes
router.get ('/clientes/especiais/aniversariantes', clientes.aniversariantes);
router.get ('/clientes/especiais/frequentes',      clientes.maisFrequentes);
router.get ('/clientes',     clientes.listar);
router.get ('/clientes/:id', clientes.buscar);
router.post('/clientes',     clientes.criar);
router.put ('/clientes/:id', clientes.atualizar);
router.delete('/clientes/:id', requerPerfil('administrador','recepcionista'), clientes.excluir);

// Agendamentos
router.get ('/agendamentos/horarios/disponiveis', agendamentos.horariosDisponiveis);
router.get ('/agendamentos',     agendamentos.listar);
router.get ('/agendamentos/:id', agendamentos.buscar);
router.post('/agendamentos',     agendamentos.criar);
router.put ('/agendamentos/:id', agendamentos.atualizar);
router.patch('/agendamentos/:id/status', agendamentos.atualizarStatus);
router.delete('/agendamentos/:id', agendamentos.cancelar);

// Serviços
router.get   ('/servicos',     servicos.listar);
router.get   ('/servicos/:id', servicos.buscar);
router.post  ('/servicos',     requerPerfil('administrador'), servicos.criar);
router.put   ('/servicos/:id', requerPerfil('administrador'), servicos.atualizar);
router.delete('/servicos/:id', requerPerfil('administrador'), servicos.excluir);

// Profissionais
router.get   ('/profissionais',     profissionais.listar);
router.get   ('/profissionais/:id', profissionais.buscar);
router.post  ('/profissionais',     requerPerfil('administrador'), profissionais.criar);
router.put   ('/profissionais/:id', requerPerfil('administrador'), profissionais.atualizar);
router.delete('/profissionais/:id', requerPerfil('administrador'), profissionais.excluir);

// Financeiro
router.get   ('/financeiro',          requerPerfil('administrador'), financeiro.resumo);
router.get   ('/financeiro/entradas', requerPerfil('administrador'), financeiro.entradas);
router.get   ('/financeiro/saidas',   requerPerfil('administrador'), financeiro.saidas);
router.post  ('/financeiro',          requerPerfil('administrador'), financeiro.criar);
router.delete('/financeiro/:id',      requerPerfil('administrador'), financeiro.excluir);

// Produtos
router.get   ('/produtos/alertas/estoque-baixo', produtos.estoqueBaixo);
router.get   ('/produtos',     produtos.listar);
router.get   ('/produtos/:id', produtos.buscar);
router.post  ('/produtos',     produtos.criar);
router.put   ('/produtos/:id', produtos.atualizar);
router.delete('/produtos/:id', requerPerfil('administrador'), produtos.excluir);

// Fidelidade
router.get ('/fidelidade',          fidelidade.ranking);
router.post('/fidelidade/resgatar', fidelidade.resgatar);
router.get ('/fidelidade/historico',fidelidade.historico);

// Relatórios
router.get('/relatorios/clientes',   requerPerfil('administrador'), relatorios.clientes);
router.get('/relatorios/financeiro', requerPerfil('administrador'), relatorios.financeiro);
router.get('/relatorios/servicos',   requerPerfil('administrador'), relatorios.servicos);

export default router;
