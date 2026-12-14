# Soft Bank — Projeto Integrador Senac

Projeto do curso de **Assistente de Programação Web**. A Soft Bank é uma fintech fictícia:
o sistema demonstra o pedido de uma maquininha, o acesso à conta do lojista,
um PDV virtual, o extrato e transferências Pix simuladas. Não há pagamentos,
entregas ou movimentação de dinheiro reais. Use apenas dados fictícios.

## Executar localmente

**Pré-requisitos:** Git, Node.js 22 ou superior em uma versão suportada, npm e um navegador.
O SQLite é incorporado à aplicação; não é necessário instalar um servidor de banco de dados.

1. Clone o repositório e entre na pasta da API:

   ```sh
   git clone https://github.com/Joaovictoreth1/SOFT-BANK-.git
   cd SOFT-BANK-/backend
   npm ci
   ```

2. Opcionalmente, copie `.env.example` para `.env` (no PowerShell, use
   `Copy-Item .env.example .env`). O padrão é executar em `127.0.0.1:3000`,
   com o banco em `database/soft-bank.sqlite`. Se quiser manter sessões entre
   reinícios, salve em `JWT_SECRET` um segredo aleatório com pelo menos 32
   bytes; sem configuração, o servidor gera um segredo novo a cada execução.

   ```sh
   cp .env.example .env
   ```

3. Crie o banco e os dados de demonstração, depois inicie o servidor:

   ```sh
   npm run seed
   npm start
   ```

   O servidor também aplica `database/schema.sql` ao iniciar e insere o seed
   se não houver clientes. Reexecutar o seed não sobrescreve contas nem
   movimentos existentes.

4. Abra <http://127.0.0.1:3000>. Na página de login, clique em **Usar conta de demonstração** e depois em **Entrar**:

   | Campo | Valor |
   | --- | --- |
   | E-mail | `loja@softbank.com.br` |
   | CNPJ fictício | `12.345.678/0001-90` |
   | Senha | `123456` |

   A conta tem duas maquininhas, nove vendas e um saque, com saldo inicial de **R$ 985,29**.
   O frontend não exige build; a landing page usa Tailwind via CDN, e as fontes e os ícones também são carregados de CDNs.

Execute `npm test` em `backend/` para rodar os testes automatizados. Os testes da API usam SQLite em memória e não alteram o banco local.

## Estrutura

| Pasta | Responsabilidade |
| --- | --- |
| `frontend/` | Landing page, pedido, login, painel, estilos compartilhados e módulos JavaScript. |
| `backend/` | API Express, rotas, controllers, serviços, autenticação, seed e testes. Serve também o frontend. |
| `database/` | `schema.sql` documentado e arquivo SQLite local gerado em execução (ignorado pelo Git). |

O arquivo `soft_bank_premium.html` na raiz é o protótipo original. A aplicação usa sua evolução em `frontend/index.html`.

## Regras de negócio

| Modalidade de venda | Taxa |
| --- | --- |
| Débito | 0,99% |
| Crédito 1x | 2,49% |
| Crédito parcelado | 2,49% + 0,90 ponto percentual por parcela adicional, entre 2x e 12x (3,39% a 12,39%). |
| Pix | 0,00% |

- A taxa é arredondada para o centavo mais próximo. A venda credita o valor bruto menos a taxa e atualiza o saldo assim que é confirmada.
- O saque Pix simulado não tem taxa. Só é registrado se houver saldo suficiente; aparece como saída negativa no extrato, com descrição opcional. O saldo e o extrato são gravados na mesma transação do banco.
- O resumo separa vendas brutas, taxas, vendas líquidas antes dos saques e total sacado. Filtrar o extrato não muda os totais da conta.
- O pedido cria uma conta e uma maquininha com protocolo `SB-YYYYMMDD-XXXX`. Documento e e-mail são únicos; o CPF/CNPJ passa por validação simples de formato e tamanho.
- Senhas são armazenadas como hash bcrypt. O login emite um JWT válido por oito horas; a API valida a sessão e restringe os dados ao lojista autenticado. O navegador guarda o token no armazenamento local e o remove ao sair. A conta e a senha publicadas são exclusivamente para demonstração.

## Modelagem do banco de dados (DER)

```mermaid
erDiagram
    clientes ||--o{ maquininhas_pedidos : solicita
    clientes ||--o{ transacoes : movimenta
    clientes ||--o{ saques : realiza
    maquininhas_pedidos o|--o{ transacoes : vincula
    transacoes ||--o| saques : detalha

    clientes {
        integer id PK
        text documento UK
        text email UK
        text senha_hash
        real saldo
    }
    maquininhas_pedidos {
        integer id PK
        integer cliente_id FK
        text protocolo UK
        text modelo
        text status
        text endereco_entrega
    }
    transacoes {
        integer id PK
        integer cliente_id FK
        integer maquininha_id FK "Opcional"
        text tipo
        text modalidade
        real valor_bruto
        real valor_taxa
        real valor_liquido
    }
    saques {
        integer id PK
        integer cliente_id FK
        integer transacao_id FK, UK
        text chave_pix
        text tipo_chave
        real valor
    }
```

## API REST

Envie requisições com corpo em JSON. Para rotas protegidas, use
`Authorization: Bearer <token>`. Os erros retornam um status HTTP e
`{ "mensagem": "..." }`.

| Método e rota | JWT? | Entrada / resultado |
| --- | --- | --- |
| `GET /api/health` | Não | Disponibilidade da API e acesso ao banco. |
| `POST /api/auth/login` | Não | `identificador` (e-mail ou CPF/CNPJ) e `senha`; retorna `token` e `cliente`. |
| `GET /api/auth/me` | Sim | Conta autenticada e saldo atual. |
| `POST /api/pedidos` | Não | `nome`, `documento`, `email`, `telefone`, `modelo`, `endereco`, `senha`; retorna protocolo, pedido, cliente e token. |
| `GET /api/pedidos` | Sim | Maquininhas vinculadas, protocolos e status de entrega. |
| `GET /api/transacoes` | Sim | Extrato e resumo da conta. Aceita filtro opcional `?modalidade=`. |
| `POST /api/transacoes` | Sim | `valor_bruto`, `modalidade`, `bandeira`, `parcelas` (obrigatório para parcelado) e `maquininha_id` opcional; retorna transação e saldo. |
| `POST /api/saques` | Sim | `chave_pix`, `valor`, `tipo_chave` e `descricao` opcionais; retorna saque, transação e saldo. |
| `GET /api/saques` | Sim | Saques simulados da conta. |
