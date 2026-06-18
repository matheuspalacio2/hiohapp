# ✦ HioApp
### Sistema completo para salão de beleza — Node.js + PostgreSQL

---

## Estrutura do projeto

```
hioapp/
│
├── backend/
│   ├── src/
│   │   ├── server.js              ← Servidor principal (Express + Socket.io)
│   │   ├── config/
│   │   │   ├── db.js              ← Conexão PostgreSQL (pool)
│   │   │   └── dbSetup.js         ← Script de configuração inicial
│   │   ├── middleware/
│   │   │   └── auth.js            ← JWT (autenticar, requerPerfil)
│   │   ├── routes/
│   │   │   └── index.js           ← Todas as rotas da API REST
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── dashboardController.js
│   │   │   ├── clienteController.js
│   │   │   ├── agendamentoController.js
│   │   │   ├── servicoController.js
│   │   │   ├── profissionalController.js
│   │   │   ├── financeiroController.js
│   │   │   ├── produtoController.js
│   │   │   ├── fidelidadeController.js
│   │   │   └── relatorioController.js
│   │   └── services/
│   │       └── whatsappService.js ← Fila WhatsApp + lembretes
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── index.html                 ← SPA principal
│   └── login.html                 ← Tela de login
│
└── database/
    └── schema.sql                 ← Schema PostgreSQL completo
```

---

## Instalação — passo a passo

### 1. Instalar Node.js 20 LTS
```bash
# Windows / Mac: https://nodejs.org

# Linux Ubuntu:
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # deve mostrar v20.x.x
```

### 2. Instalar PostgreSQL
```bash
# Linux:
sudo apt install postgresql -y
sudo systemctl start postgresql

# Mac:
brew install postgresql@16
brew services start postgresql@16

# Windows: https://www.postgresql.org/download/windows
```

### 3. Criar o banco de dados
```bash
sudo -u postgres psql    # Linux
psql -U postgres         # Windows/Mac

# Dentro do psql:
CREATE DATABASE hioapp;
\q
```

### 4. Clonar e instalar dependências
```bash
cd hioapp/backend
npm install
```

### 5. Configurar variáveis de ambiente
```bash
cp .env.example .env
```

Edite o `.env`:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=hioapp
DB_USER=postgres
DB_PASS=sua_senha_aqui
JWT_SECRET=troque_por_string_longa_aleatoria
FRONTEND_URL=http://localhost:3000
```

### 6. Configurar banco e criar admin
```bash
npm run db:setup
```

Saída esperada:
```
🌸 Configurando HioApp...
📦 Criando tabelas...   ✅ Tabelas criadas!
👤 Criando administrador...  ✅ Admin criado!
   📧 E-mail: palaciomatheus22@gmail.com
   🔑 Senha:  Mat@1998#!
✅ Banco configurado!
```

### 7. Rodar o servidor
```bash
npm run dev       # desenvolvimento (com nodemon)
npm start         # produção
```

### 8. Acessar o sistema
Abra o navegador em: **http://localhost:3000**

Login: `palaciomatheus22@gmail.com` / `Mat@1998#!`

---

## API REST — Endpoints

| Método | Rota                                    | Descrição                         | Perfil         |
|--------|-----------------------------------------|-----------------------------------|----------------|
| POST   | /api/auth/login                         | Login → retorna JWT               | público        |
| POST   | /api/auth/registrar                     | Criar usuário                     | público        |
| GET    | /api/auth/me                            | Dados do usuário logado           | todos          |
| GET    | /api/dashboard                          | Métricas do painel                | todos          |
| GET    | /api/clientes                           | Listar (com paginação e busca)    | todos          |
| POST   | /api/clientes                           | Criar cliente                     | todos          |
| GET    | /api/clientes/:id                       | Detalhe + histórico               | todos          |
| PUT    | /api/clientes/:id                       | Atualizar                         | todos          |
| DELETE | /api/clientes/:id                       | Remover (soft delete)             | admin/recepc.  |
| GET    | /api/clientes/especiais/aniversariantes | Aniversariantes do mês            | todos          |
| GET    | /api/clientes/especiais/frequentes      | Mais frequentes                   | todos          |
| GET    | /api/agendamentos                       | Listar (por data ou semana)       | todos          |
| POST   | /api/agendamentos                       | Criar + notif. WhatsApp           | todos          |
| GET    | /api/agendamentos/:id                   | Detalhe                           | todos          |
| PUT    | /api/agendamentos/:id                   | Atualizar                         | todos          |
| PATCH  | /api/agendamentos/:id/status            | Mudar status + finalizar          | todos          |
| DELETE | /api/agendamentos/:id                   | Cancelar                          | todos          |
| GET    | /api/agendamentos/horarios/disponiveis  | Horários livres do profissional   | todos          |
| GET    | /api/servicos                           | Listar serviços                   | todos          |
| POST   | /api/servicos                           | Criar                             | admin          |
| PUT    | /api/servicos/:id                       | Atualizar                         | admin          |
| DELETE | /api/servicos/:id                       | Remover                           | admin          |
| GET    | /api/profissionais                      | Listar com métricas               | todos          |
| POST   | /api/profissionais                      | Criar                             | admin          |
| GET    | /api/financeiro                         | Resumo mensal                     | admin          |
| GET    | /api/financeiro/entradas                | Entradas                          | admin          |
| GET    | /api/financeiro/saidas                  | Saídas                            | admin          |
| POST   | /api/financeiro                         | Lançar transação                  | admin          |
| GET    | /api/produtos                           | Listar estoque                    | todos          |
| POST   | /api/produtos                           | Cadastrar produto                 | todos          |
| GET    | /api/produtos/alertas/estoque-baixo     | Produtos com estoque baixo        | todos          |
| GET    | /api/fidelidade                         | Ranking + recompensas             | todos          |
| POST   | /api/fidelidade/resgatar                | Resgatar pontos                   | todos          |
| GET    | /api/relatorios/clientes                | Relatório de clientes             | admin          |
| GET    | /api/relatorios/financeiro              | Relatório financeiro              | admin          |
| GET    | /api/relatorios/servicos                | Relatório de serviços             | admin          |

---

## WebSocket — Eventos em tempo real

| Emit (cliente → servidor) | On (servidor → cliente)   | Descrição                  |
|---------------------------|---------------------------|----------------------------|
| entrar_admin              | novo_agendamento          | Novo agendamento criado    |
| entrar_profissional       | agendamento_atualizado    | Status mudou               |
|                           | whatsapp_enviado          | Mensagem WhatsApp enviada  |

---

## WhatsApp (Evolution API)

Configure no `.env`:
```env
WHATSAPP_API_URL=http://seu-servidor:8080
WHATSAPP_API_KEY=sua_chave
WHATSAPP_INSTANCE=hioapp
```

Sem configuração, o sistema funciona em **modo simulação** (mensagens impressas no console).

---

## Cron Job — lembretes automáticos

O servidor agenda automaticamente lembretes às 10h todo dia.
Para acionar manualmente:
```bash
curl -X POST http://localhost:3000/api/notificacoes/lembretes
```

---

## Perfis de acesso

| Perfil        | Permissões                                               |
|---------------|----------------------------------------------------------|
| administrador | Acesso total — financeiro, relatórios, configurações     |
| recepcionista | Clientes, agendamentos, consultas                        |
| profissional  | Agenda própria, atualizar status dos atendimentos        |

---

## Dependências

| Pacote     | Versão | Uso                              |
|------------|--------|----------------------------------|
| express    | 4.x    | Servidor HTTP e roteamento       |
| pg         | 8.x    | Cliente PostgreSQL               |
| socket.io  | 4.x    | WebSocket em tempo real          |
| jsonwebtoken| 9.x   | Autenticação JWT                 |
| bcryptjs   | 2.x    | Hash de senhas                   |
| cors       | 2.x    | Cross-Origin Resource Sharing    |
| dotenv     | 16.x   | Variáveis de ambiente            |
| nodemon    | 3.x    | Reload automático (dev)          |
