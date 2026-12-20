-- Execute após schema.sql. São dados fictícios para a apresentação, não para produção.
-- Conta: loja@softbank.com.br / 123456 (armazenada apenas como hash bcrypt).
-- Assim como o seed da API, este script só preenche um banco sem clientes.
PRAGMA foreign_keys = ON;
BEGIN IMMEDIATE;

INSERT INTO clientes (nome, documento, email, telefone, endereco, senha_hash, created_at)
SELECT 'Café & Padaria Soft LTDA', '12345678000190', 'loja@softbank.com.br',
       '(11) 91234-5678', 'Rua da Demonstração, 123, São Paulo – SP',
       '$2b$10$fAm7Ahd7r1lHedjlw9QUF.aDHKvZgJZjyLHIfX.YKBOQOpk3UuEha',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days')
WHERE NOT EXISTS (SELECT 1 FROM clientes);

CREATE TEMP TABLE soft_bank_seed_run AS
SELECT id, endereco FROM clientes WHERE email = 'loja@softbank.com.br' AND changes() = 1;

INSERT INTO maquininhas_pedidos (cliente_id, protocolo, modelo, status, endereco_entrega, created_at)
SELECT id, strftime('SB-%Y%m%d-0001', 'now', '-25 days'),
       'Soft Bank Pro', 'Entregue', endereco, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-25 days')
FROM soft_bank_seed_run
UNION ALL
SELECT id, strftime('SB-%Y%m%d-0002', 'now', '-3 days'),
       'Soft Bank Mini', 'Em trânsito', endereco, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 days')
FROM soft_bank_seed_run;

-- Valores das vendas em centavos: bruto, taxa efetiva % e tarifa arredondada.
WITH vendas (dias, bruto, modalidade, bandeira, parcelas, percentual, tarifa) AS (VALUES
    (10,  8750, 'debito',            'Visa',       1, 0.99,   87),
    ( 9, 12490, 'credito_1x',        'Mastercard', 1, 2.49,  311),
    ( 8,  4230, 'pix',               'Pix',        1, 0.00,    0),
    ( 7, 21900, 'credito_parcelado', 'Elo',        3, 4.29,  940),
    ( 6,  6345, 'debito',            'Elo',        1, 0.99,   63),
    ( 5,  9200, 'pix',               'Pix',        1, 0.00,    0),
    ( 4, 17520, 'credito_1x',        'Visa',       1, 2.49,  436),
    ( 3, 31850, 'credito_parcelado', 'Mastercard', 6, 6.99, 2226),
    ( 2,  5360, 'debito',            'Mastercard', 1, 0.99,   53)
)
INSERT INTO transacoes (cliente_id, maquininha_id, tipo, modalidade, bandeira, parcelas,
                        valor_bruto, taxa_percentual, valor_taxa, valor_liquido, descricao, created_at)
SELECT pedido.cliente_id, pedido.id, 'venda', modalidade, bandeira, parcelas,
       bruto / 100.0, percentual, tarifa / 100.0, (bruto - tarifa) / 100.0,
       'Venda no PDV virtual', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', printf('-%d days', dias))
FROM vendas
CROSS JOIN soft_bank_seed_run AS conta
JOIN maquininhas_pedidos AS pedido ON pedido.cliente_id = conta.id AND pedido.modelo = 'Soft Bank Pro'
ORDER BY dias DESC;

INSERT INTO transacoes (cliente_id, tipo, modalidade, bandeira, valor_bruto, taxa_percentual,
                        valor_taxa, valor_liquido, descricao, created_at)
SELECT id, 'saque', 'pix', 'Pix', -150, 0, 0, -150, 'Transferência Pix simulada',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')
FROM soft_bank_seed_run;

INSERT INTO saques (cliente_id, transacao_id, chave_pix, tipo_chave, valor, created_at)
SELECT t.cliente_id, t.id, 'destino@example.com', 'email', -t.valor_liquido, t.created_at
FROM transacoes AS t JOIN soft_bank_seed_run AS conta ON t.cliente_id = conta.id
WHERE t.tipo = 'saque';

UPDATE clientes
SET saldo = (SELECT SUM(ROUND(valor_liquido * 100)) / 100.0 FROM transacoes WHERE cliente_id = clientes.id)
WHERE id IN (SELECT id FROM soft_bank_seed_run);

DROP TABLE soft_bank_seed_run;
COMMIT;
