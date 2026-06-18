-- ============================================================
--  HioApp — Schema SQLite
-- ============================================================

CREATE TABLE usuarios (
    id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    nome          TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    senha_hash    TEXT NOT NULL,
    perfil        TEXT NOT NULL CHECK (perfil IN ('administrador','recepcionista','profissional')),
    ativo         INTEGER DEFAULT 1,
    criado_em     TEXT DEFAULT (datetime('now')),
    atualizado_em TEXT DEFAULT (datetime('now'))
);

CREATE TABLE clientes (
    id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    nome              TEXT NOT NULL,
    cpf               TEXT UNIQUE,
    telefone          TEXT,
    whatsapp          TEXT,
    email             TEXT,
    data_nascimento   TEXT,
    endereco          TEXT,
    observacoes       TEXT,
    pontos_fidelidade INTEGER DEFAULT 0,
    ativo             INTEGER DEFAULT 1,
    criado_em         TEXT DEFAULT (datetime('now')),
    atualizado_em     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE profissionais (
    id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    usuario_id    TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
    nome          TEXT NOT NULL,
    especialidade TEXT,
    telefone      TEXT,
    email         TEXT,
    comissao      REAL DEFAULT 0.00,
    ativo         INTEGER DEFAULT 1,
    criado_em     TEXT DEFAULT (datetime('now')),
    atualizado_em TEXT DEFAULT (datetime('now'))
);

CREATE TABLE servicos (
    id          TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    nome        TEXT NOT NULL,
    descricao   TEXT,
    valor       REAL NOT NULL DEFAULT 0.00,
    duracao_min INTEGER NOT NULL DEFAULT 60,
    categoria   TEXT,
    ativo       INTEGER DEFAULT 1,
    criado_em   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE agendamentos (
    id               TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    cliente_id       TEXT NOT NULL REFERENCES clientes(id),
    profissional_id  TEXT NOT NULL REFERENCES profissionais(id),
    servico_id       TEXT NOT NULL REFERENCES servicos(id),
    data_hora        TEXT NOT NULL,
    data_hora_fim    TEXT,
    status           TEXT NOT NULL DEFAULT 'agendado'
                     CHECK (status IN ('agendado','confirmado','em_atendimento','finalizado','cancelado')),
    observacoes      TEXT,
    valor_cobrado    REAL,
    criado_por       TEXT REFERENCES usuarios(id),
    criado_em        TEXT DEFAULT (datetime('now')),
    atualizado_em    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE atendimentos (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    agendamento_id  TEXT REFERENCES agendamentos(id),
    cliente_id      TEXT NOT NULL REFERENCES clientes(id),
    profissional_id TEXT NOT NULL REFERENCES profissionais(id),
    servico_id      TEXT NOT NULL REFERENCES servicos(id),
    valor           REAL NOT NULL,
    comissao_valor  REAL,
    pontos_gerados  INTEGER DEFAULT 0,
    forma_pagamento TEXT DEFAULT 'dinheiro'
                    CHECK (forma_pagamento IN ('dinheiro','pix','cartao_credito','cartao_debito')),
    finalizado_em   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE produtos (
    id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    nome           TEXT NOT NULL,
    categoria      TEXT,
    fornecedor     TEXT,
    quantidade     INTEGER DEFAULT 0,
    estoque_minimo INTEGER DEFAULT 5,
    valor_compra   REAL DEFAULT 0.00,
    valor_venda    REAL DEFAULT 0.00,
    ativo          INTEGER DEFAULT 1,
    criado_em      TEXT DEFAULT (datetime('now')),
    atualizado_em  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE categorias_financeiro (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('entrada','saida'))
);

CREATE TABLE transacoes (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    tipo            TEXT NOT NULL CHECK (tipo IN ('entrada','saida')),
    categoria_id    INTEGER REFERENCES categorias_financeiro(id),
    descricao       TEXT NOT NULL,
    valor           REAL NOT NULL,
    data_transacao  TEXT NOT NULL DEFAULT (date('now')),
    atendimento_id  TEXT REFERENCES atendimentos(id),
    criado_em       TEXT DEFAULT (datetime('now'))
);

CREATE TABLE recompensas (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nome       TEXT NOT NULL,
    pontos     INTEGER NOT NULL,
    servico_id TEXT REFERENCES servicos(id),
    descricao  TEXT,
    ativo      INTEGER DEFAULT 1
);

CREATE TABLE resgates (
    id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    cliente_id    TEXT NOT NULL REFERENCES clientes(id),
    recompensa_id INTEGER NOT NULL REFERENCES recompensas(id),
    pontos_usados INTEGER NOT NULL,
    resgatado_em  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE notificacoes (
    id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    agendamento_id TEXT REFERENCES agendamentos(id),
    cliente_id     TEXT NOT NULL REFERENCES clientes(id),
    tipo           TEXT DEFAULT 'confirmacao',
    mensagem       TEXT,
    enviado        INTEGER DEFAULT 0,
    enviado_em     TEXT,
    criado_em      TEXT DEFAULT (datetime('now'))
);

-- Índices
CREATE INDEX idx_agendamentos_data    ON agendamentos(data_hora);
CREATE INDEX idx_agendamentos_cliente ON agendamentos(cliente_id);
CREATE INDEX idx_agendamentos_prof    ON agendamentos(profissional_id);
CREATE INDEX idx_agendamentos_status  ON agendamentos(status);
CREATE INDEX idx_clientes_nome        ON clientes(nome);
CREATE INDEX idx_transacoes_data      ON transacoes(data_transacao);

-- Dados iniciais
INSERT INTO categorias_financeiro (nome, tipo) VALUES
  ('Serviços realizados','entrada'),('Venda de produtos','entrada'),
  ('Salários/Comissões','saida'),('Aluguel','saida'),
  ('Energia elétrica','saida'),('Água','saida'),
  ('Compra de produtos','saida'),('Manutenção','saida'),
  ('Marketing','saida'),('Outros','saida');

INSERT INTO servicos (nome, descricao, valor, duracao_min, categoria) VALUES
  ('Corte Feminino','Corte personalizado com lavagem e finalização',80.00,60,'Cabelo'),
  ('Escova','Escova clássica com modelagem',60.00,45,'Cabelo'),
  ('Coloração','Tintura completa com hidratação inclusa',150.00,90,'Cabelo'),
  ('Manicure','Cuidados completos para mãos e unhas',45.00,50,'Unhas'),
  ('Pedicure','Cuidados completos para pés e unhas',50.00,60,'Unhas'),
  ('Design de Sobrancelha','Modelagem e definição com henna opcional',40.00,30,'Estética'),
  ('Maquiagem','Maquiagem artística para festas e eventos',120.00,60,'Estética'),
  ('Hidratação Capilar','Tratamento intensivo para nutrição dos fios',90.00,60,'Cabelo'),
  ('Progressiva','Alisamento profissional com produto premium',180.00,120,'Cabelo');

INSERT INTO recompensas (nome, pontos, descricao) VALUES
  ('Escova Grátis',500,'Uma escova completa sem custo'),
  ('Manicure Grátis',450,'Manicure completa sem custo'),
  ('Hidratação Capilar',900,'Hidratação intensiva sem custo'),
  ('30% off na Coloração',600,'Desconto de 30% em coloração');
