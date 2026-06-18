// backend/src/server.js
import express         from 'express';
import { createServer } from 'http';
import { Server }      from 'socket.io';
import cors            from 'cors';
import dotenv          from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

import routes from './routes/index.js';
import { processarFila, enviarLembretes } from './services/whatsappService.js';
import { initializeDatabase } from './config/dbSetup.js';

// Inicializar o banco de dados assim que o servidor iniciar
initializeDatabase();

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const app       = express();
const server    = createServer(app);

// ── Socket.io ─────────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || '*', methods: ['GET','POST'] }
});
app.set('io', io);

// ── Middlewares ───────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir frontend estático
app.use(express.static(join(__dirname, '../../frontend')));

// Logger
app.use((req, _res, next) => {
  if (req.path.startsWith('/api')) {
    console.log(`[${new Date().toLocaleTimeString('pt-BR')}] ${req.method} ${req.path}`);
  }
  next();
});

// ── API Routes ────────────────────────────────────────────
app.use('/api', routes);

// Health check
app.get('/api/health', (_req, res) => res.json({
  status: 'ok',
  servico: 'hioapp',
  versao: '1.0.0',
  timestamp: new Date().toISOString()
}));

// Lembrete manual via rota
app.post('/api/notificacoes/lembretes', async (_req, res) => {
  await enviarLembretes().catch(e => console.error(e));
  res.json({ message: 'Lembretes processados.' });
});

// SPA fallback — servir index.html para rotas do frontend
app.get('*', (_req, res) => {
  res.sendFile(join(__dirname, '../../frontend/index.html'));
});

// ── WebSocket ─────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[WS] Conectado: ${socket.id}`);

  socket.on('entrar_admin', () => {
    socket.join('admin');
    console.log(`[WS] ${socket.id} → sala admin`);
  });

  socket.on('entrar_profissional', ({ profissional_id }) => {
    socket.join(`prof_${profissional_id}`);
    console.log(`[WS] ${socket.id} → sala prof_${profissional_id}`);
  });

  socket.on('disconnect', () => {
    console.log(`[WS] Desconectado: ${socket.id}`);
  });
});

// ── Cron Jobs ─────────────────────────────────────────────
// Processar fila WhatsApp a cada 30s
setInterval(() => processarFila(io), 30_000);

// Enviar lembretes todos os dias às 10h
function agendarLembretes() {
  const agora   = new Date();
  const proximas = new Date(agora);
  proximas.setHours(10, 0, 0, 0);
  if (proximas <= agora) proximas.setDate(proximas.getDate() + 1);
  const msAte = proximas.getTime() - agora.getTime();

  setTimeout(() => {
    enviarLembretes().catch(console.error);
    setInterval(() => enviarLembretes().catch(console.error), 24 * 60 * 60 * 1000);
  }, msAte);

  console.log(`[Cron] Lembretes agendados para ${proximas.toLocaleString('pt-BR')}`);
}
agendarLembretes();

// ── Iniciar servidor ──────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n╔══════════════════════════════════════╗`);
  console.log(`║   ✦ HioApp — Servidor ativo    ║`);
  console.log(`╠══════════════════════════════════════╣`);
  console.log(`║  Sistema:  http://localhost:${PORT}       ║`);
  console.log(`║  API:      http://localhost:${PORT}/api   ║`);
  console.log(`║  Health:   http://localhost:${PORT}/api/health ║`);
  console.log(`╚══════════════════════════════════════╝\n`);
});

export { io };
