// backend/src/services/whatsappService.js
import { query } from '../config/db.js';

// Enfileirar notificação após criar agendamento
export async function enfileirarNotificacao(agendamentoId) {
  try {
    const { rows } = await query(
      `SELECT ag.data_hora,
              c.nome AS cliente_nome, c.whatsapp,
              s.nome AS servico_nome,
              p.nome AS profissional_nome
       FROM agendamentos ag
       JOIN clientes      c ON c.id=ag.cliente_id
       JOIN servicos      s ON s.id=ag.servico_id
       JOIN profissionais p ON p.id=ag.profissional_id
       WHERE ag.id=$1`,
      [agendamentoId]
    );

    if (!rows[0]) return;
    const ag = rows[0];

    const data  = new Date(ag.data_hora);
    const dtFmt = data.toLocaleDateString('pt-BR');
    const hrFmt = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const mensagem = [
      `Olá, ${ag.cliente_nome}! 💇‍♀️`,
      ``,
      `Seu horário foi confirmado!`,
      ``,
      `📅 Data: ${dtFmt}`,
      `🕐 Hora: ${hrFmt}`,
      `✂️  Serviço: ${ag.servico_nome}`,
      `👩 Profissional: ${ag.profissional_nome}`,
      ``,
      `Responda CONFIRMAR ou CANCELAR.`,
      ``,
      `— HioApp 🌸`,
    ].join('\n');

    await query(
      `INSERT INTO notificacoes (agendamento_id, cliente_id, mensagem)
       SELECT $1, cliente_id, $2 FROM agendamentos WHERE id=$1`,
      [agendamentoId, mensagem]
    );
  } catch (err) {
    console.error('[WhatsApp] Erro ao enfileirar notificação:', err.message);
  }
}

// Processar fila (chamado pelo cron a cada 30s)
export async function processarFila(io) {
  try {
    const { rows } = await query(
      `SELECT n.*, c.whatsapp FROM notificacoes n
       JOIN clientes c ON c.id=n.cliente_id
       WHERE n.enviado=FALSE AND n.criado_em < NOW() - INTERVAL '5 seconds'
       LIMIT 10`
    );

    for (const notif of rows) {
      const sucesso = await enviarWhatsApp(notif.whatsapp, notif.mensagem);
      await query(
        'UPDATE notificacoes SET enviado=$1, enviado_em=NOW() WHERE id=$2',
        [sucesso, notif.id]
      );
      if (sucesso) {
        io?.to('admin').emit('whatsapp_enviado', { cliente_id: notif.cliente_id });
      }
    }
  } catch (err) {
    console.error('[WhatsApp] Erro ao processar fila:', err.message);
  }
}

// Lembretes 24h antes
export async function enviarLembretes() {
  try {
    const { rows } = await query(
      `SELECT ag.id, c.nome, c.whatsapp, ag.data_hora, s.nome AS servico
       FROM agendamentos ag
       JOIN clientes c ON c.id=ag.cliente_id
       JOIN servicos s ON s.id=ag.servico_id
       WHERE ag.status='agendado'
         AND ag.data_hora BETWEEN NOW()+INTERVAL '23 hours' AND NOW()+INTERVAL '25 hours'`
    );

    for (const ag of rows) {
      const data  = new Date(ag.data_hora);
      const dtFmt = data.toLocaleDateString('pt-BR');
      const hrFmt = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      const msg = `Olá, ${ag.nome}! 🌸\n\nLembrete: amanhã você tem horário!\n\n📅 ${dtFmt} às ${hrFmt}\n✂️  ${ag.servico}\n\nResponda CONFIRMAR ou CANCELAR.\n\n— HioApp`;
      await enviarWhatsApp(ag.whatsapp, msg);
    }
  } catch (err) {
    console.error('[WhatsApp] Erro ao enviar lembretes:', err.message);
  }
}

// Envio real via Evolution API
async function enviarWhatsApp(numero, mensagem) {
  const apiUrl    = process.env.WHATSAPP_API_URL || '';
  const apiKey    = process.env.WHATSAPP_API_KEY || '';
  const instancia = process.env.WHATSAPP_INSTANCE || 'hioapp';

  // Sem configuração → modo simulação
  if (!apiUrl || !apiKey) {
    console.log(`\n[WhatsApp-DEV] Para: ${numero}\n${mensagem}\n${'─'.repeat(40)}`);
    return true;
  }

  try {
    const numeroFmt = `55${numero.replace(/\D/g, '')}@s.whatsapp.net`;
    const res = await fetch(`${apiUrl}/message/sendText/${instancia}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', apikey: apiKey },
      body:    JSON.stringify({
        number: numeroFmt,
        textMessage: { text: mensagem },
        options: { delay: 1200, presence: 'composing' },
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[WhatsApp] Erro na API:', err.message);
    return false;
  }
}
