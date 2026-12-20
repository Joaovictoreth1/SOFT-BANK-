-- Soft Bank: modelo relacional da demonstração. Valores monetários em reais
-- com duas casas decimais; a API faz os cálculos e arredondamentos em centavos.
-- Datas em UTC, no formato ISO 8601.

-- Uma conta por documento e e-mail. A senha nunca é armazenada em texto puro.
CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    documento TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    telefone TEXT NOT NULL,
    endereco TEXT NOT NULL,
    senha_hash TEXT NOT NULL,
    saldo REAL NOT NULL DEFAULT 0 CHECK (saldo >= 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Uma conta pode ter várias maquininhas, cada uma identificada por um protocolo.
CREATE TABLE IF NOT EXISTS maquininhas_pedidos (
    id INTEGER PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    protocolo TEXT NOT NULL UNIQUE,
    modelo TEXT NOT NULL CHECK (modelo IN ('Soft Bank Pro', 'Soft Bank Mini')),
    status TEXT NOT NULL DEFAULT 'Pedido confirmado'
        CHECK (status IN ('Pedido confirmado', 'Em separação', 'Em trânsito', 'Entregue')),
    endereco_entrega TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (id, cliente_id)
);

-- O extrato reúne vendas, saques e estornos. Um estorno é uma saída vinculada à venda original.
-- O PDV virtual pode registrar uma venda sem associá-la a uma maquininha física.
CREATE TABLE IF NOT EXISTS transacoes (
    id INTEGER PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    maquininha_id INTEGER,
    tipo TEXT NOT NULL CHECK (tipo IN ('venda', 'saque')),
    modalidade TEXT NOT NULL CHECK (modalidade IN ('debito', 'credito_1x', 'credito_parcelado', 'pix')),
    bandeira TEXT NOT NULL CHECK (bandeira IN ('Visa', 'Mastercard', 'Elo', 'Pix')),
    parcelas INTEGER NOT NULL DEFAULT 1 CHECK (parcelas BETWEEN 1 AND 12),
    valor_bruto REAL NOT NULL,
    taxa_percentual REAL NOT NULL,
    valor_taxa REAL NOT NULL CHECK (valor_taxa >= 0),
    valor_liquido REAL NOT NULL,
    descricao TEXT NOT NULL,
    estorno_de_id INTEGER REFERENCES transacoes(id),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (id, cliente_id),
    FOREIGN KEY (maquininha_id, cliente_id) REFERENCES maquininhas_pedidos(id, cliente_id),
    CHECK (
        (tipo = 'venda' AND valor_bruto > 0 AND valor_liquido >= 0)
        OR (tipo = 'saque' AND valor_bruto < 0 AND valor_liquido < 0)
    )
);

-- Cada saque simulado detalha uma única saída do extrato. Não há envio real via Pix.
CREATE TABLE IF NOT EXISTS saques (
    id INTEGER PRIMARY KEY,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    transacao_id INTEGER NOT NULL UNIQUE,
    chave_pix TEXT NOT NULL,
    tipo_chave TEXT NOT NULL,
    valor REAL NOT NULL CHECK (valor > 0),
    status TEXT NOT NULL DEFAULT 'Concluído',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (transacao_id, cliente_id) REFERENCES transacoes(id, cliente_id)
);

CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON maquininhas_pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_transacoes_cliente_data ON transacoes(cliente_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transacoes_estorno ON transacoes(estorno_de_id) WHERE estorno_de_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_saques_cliente ON saques(cliente_id);
