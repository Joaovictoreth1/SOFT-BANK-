# Soft Bank — Projeto Integrador Senac

Projeto do curso de **Assistente de Programação Web** sobre uma fintech fictícia,
com duas experiências que podem ser publicadas separadamente:

- **Landing cinematográfica:** o `index.html` da raiz é a página de entrada do
  GitHub Pages em <https://joaovictoreth1.github.io/SOFT-BANK-/>. O terminal e o
  app são maquetes; saldos e taxas são ilustrativos. A página não usa a API nem
  oferece cadastro, pagamentos, contratação ou coleta de dados. O endereço
  antigo, `soft_bank_premium.html`, redireciona para a landing.
- **Sistema completo:** a API Express serve as telas em `frontend/` e usa
  autenticação e SQLite. Demonstra o pedido de uma maquininha, o acesso à conta
  do lojista, um PDV virtual, o extrato e transferências Pix simuladas. Para
  publicar o sistema, use um host separado que execute Node.js e mantenha o
  arquivo SQLite em armazenamento persistente; o Pages serve apenas arquivos
  estáticos, não a API. Não há pagamentos, entregas ou movimentação de dinheiro
  reais. Use apenas dados fictícios.
  O aplicativo em `mobile/` roda em Android e iOS e usa a mesma conta e o
  mesmo banco que o painel web.

## Abrir a landing localmente

Na raiz do repositório:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Abra <http://127.0.0.1:8080/>. Não é necessário build nem acesso a CDNs.
A página funciona sem JavaScript e mantém a maquete estática sem WebGL 2
ou com a preferência por movimento reduzido.

Em navegadores compatíveis, o terminal em 3D é carregado ao rolar até a
maquete ou mover o ponteiro sobre ela. A versão local do Three.js 0.187.0
foi empacotada com esbuild a partir de `src/Three.js`, usando os símbolos
importados por `assets/terminal.js`. Licença: [MIT](assets/vendor/three.LICENSE.txt).

## Executar a API e o frontend localmente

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
   O frontend do sistema não exige build; sua página inicial usa Tailwind via CDN, e as fontes e os ícones também são carregados de CDNs.

Execute `npm test` em `backend/` para rodar os testes automatizados. Os testes da API usam SQLite em memória e não alteram o banco local.

## Estrutura

| Pasta | Responsabilidade |
| --- | --- |
| `frontend/` | Landing page, pedido, login, painel, estilos compartilhados e módulos JavaScript. |
| `backend/` | API Express, rotas, controllers, serviços, autenticação, seed e testes. Serve também o frontend. |
| `database/` | `schema.sql` documentado, `seed.sql` demonstrativo e arquivo SQLite local gerado em execução (ignorado pelo Git). |
| `mobile/` | Aplicativo Android e iOS em React Native e Expo. |

## Banco de dados SQLite

O SQLite fica **no servidor**, não no celular. Vendas, pedidos, saques e estornos
feitos pelo aplicativo ou pelo navegador aparecem no mesmo extrato e saldo da
conta depois de atualizar. `database/schema.sql` cria as tabelas e índices;
`database/seed.sql` é a versão em SQL puro dos dados de demonstração.

**Subir API, painel web e banco com Docker Compose:** da raiz do repositório,
com Docker e Compose instalados, execute:

```sh
docker compose up --build
```

Abra <http://localhost:3000>. O servidor inicializa o esquema e a conta demo ao
subir. O arquivo `/app/data/softbank.db` fica no volume nomeado `softbank-data`;
parar ou recriar o contêiner não apaga os dados. Não use `docker compose down -v`
se quiser preservá-los. Por padrão a porta é publicada só no computador local.
Para a demonstração em um celular na mesma rede Wi-Fi, use
`SOFTBANK_BIND=0.0.0.0 docker compose up` em uma rede confiável. Não exponha a
conta demonstrativa à internet.

**Executar SQL puro**, opcional, com o CLI `sqlite3` instalado:

```sh
sqlite3 -bail database/soft-bank.sqlite < database/schema.sql
sqlite3 -bail database/soft-bank.sqlite < database/seed.sql
sqlite3 database/soft-bank.sqlite "SELECT nome, saldo FROM clientes;"
```

O seed só é aplicado se ainda não houver clientes. Se estiver usando Docker,
o volume do contêiner é separado desse arquivo local.

## Aplicativo Android e iOS

1. Inicie a API pela seção [Execução local](#executar-a-api-e-o-frontend-localmente)
   ou pelo Docker Compose acima.
2. Em outro terminal, da raiz, instale e inicie o app (**Node.js 22.13+ na
   linha 22, ou Node.js 24.3+ na linha 24**):

   ```sh
   cd mobile
   npm install
   npx expo start
   ```

3. Escolha onde abrir:

   | Dispositivo | Como abrir | URL padrão da API |
   | --- | --- | --- |
   | Emulador Android (Android Studio) | Inicie o emulador e pressione `a` no terminal do Expo. | `http://10.0.2.2:3000` |
   | Simulador iOS (macOS com Xcode) | Inicie o simulador e pressione `i`. | `http://localhost:3000` |
   | Celular Android ou iPhone | Instale uma versão do **Expo Go** compatível com o SDK 58 e escaneie o QR Code do Expo. No login, abra **Configurar endereço da API**. | Informe o IP do computador, ex. `http://192.168.1.10:3000`. |

   No celular físico, os dois aparelhos devem estar na mesma rede Wi-Fi e a
   porta 3000 deve estar liberada localmente. Sem Docker, exponha a API à rede
   local com `HOST=0.0.0.0 npm start` em `backend/`. Não use `localhost` no
   celular físico: ele aponta para o próprio aparelho. Como alternativa à
   tela de login, defina `EXPO_PUBLIC_API_URL=http://192.168.1.10:3000` no
   ambiente ou em `mobile/.env.local` e reinicie o Expo. Use HTTPS fora da rede
   local; não coloque senhas, tokens ou segredos em variáveis `EXPO_PUBLIC_*`.
4. Toque em **Preencher conta demo** e em **Entrar**. Use a barra inferior
   para registrar uma venda no PDV, consultar o extrato e estornar uma venda,
   simular um saque Pix ou pedir outra maquininha. O aplicativo guarda o token
   no armazenamento seguro do dispositivo, não a senha.

Este é um app Expo para execução de desenvolvimento. Não há APK/IPA assinados
nem publicação nas lojas neste repositório.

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
| `POST /api/pedidos/adicional` | Sim | `modelo` e `endereco_entrega` opcional (usa o cadastro se omitido); retorna protocolo e pedido. |
| `GET /api/transacoes` | Sim | Extrato e resumo da conta. Aceita filtro opcional `?modalidade=`. |
| `POST /api/transacoes` | Sim | `valor_bruto`, `modalidade`, `bandeira`, `parcelas` (obrigatório para parcelado) e `maquininha_id` opcional; retorna transação e saldo. |
| `POST /api/transacoes/:id/estornar` | Sim | Estorna uma venda da conta uma única vez, se houver saldo para debitar o valor líquido. Retorna a venda, o estorno, o saldo e o resumo atualizado. |
| `POST /api/saques` | Sim | `chave_pix`, `valor`, `tipo_chave` e `descricao` opcionais; retorna saque, transação e saldo. |
| `GET /api/saques` | Sim | Saques simulados da conta. |

No extrato do painel, **Exportar CSV** baixa apenas as movimentações que correspondem
aos filtros e à busca atuais, em UTF-8 com BOM e separador `;` para o Excel em português.
O estorno mantém a venda original marcada no extrato e registra uma saída separada.
Vendas estornadas não entram nos totais de vendas e taxas; estornos não contam como saques Pix.
