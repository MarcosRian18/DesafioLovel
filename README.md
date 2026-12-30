# naPorta Orders API

API REST para o portal da **naPorta** gerenciar pedidos de entrega. O cliente autentica com JWT, cria pedidos, lista, filtra, edita e exclui de forma lógica.

![Fluxo da aplicação](docs/naporta-fluxo-arquitetura.jpg)

## O problema que resolve

A operação precisa de um backend único para o portal web consultar e atualizar pedidos. Sem essa API, o portal não consegue:

- autenticar quem acessa os dados
- registrar um pedido com cliente, endereço e itens
- localizar pedidos por número, status ou período
- corrigir um pedido sem recriar o cadastro
- remover um pedido da operação sem apagar o histórico

Esta API cobre esse fluxo de ponta a ponta.

## Arquitetura

A aplicação segue o padrão modular do NestJS. Cada capacidade fica no próprio módulo, o controller cuida só do HTTP e o service concentra a regra de negócio.

```text
Cliente (portal / Thunder Client)
        │  REST + Authorization: Bearer <token>
        ▼
API NestJS
  ├── AuthModule     login e emissão do JWT
  ├── UsersModule    cadastro de usuário
  ├── OrdersModule   CRUD e filtros de pedidos
  └── PrismaModule   acesso ao banco
        │
        ▼
PostgreSQL
  ├── User
  ├── Order
  └── OrderItem
```

Decisões principais:

- **NestJS + TypeScript**: organização por módulos, injeção de dependência e validação na entrada.
- **PostgreSQL + Prisma**: banco relacional, migrations e seed.
- **JWT Bearer**: rotas de pedidos exigem token. Cadastro e login são públicos.
- **Soft delete**: `DELETE /orders/:id` preenche `deletedAt`. O pedido some da listagem e continua no banco.
- **DTOs com class-validator**: body e query são validados antes de chegar no service.

A imagem do topo mostra a divisão em containers: `API :3000` e `PostgreSQL :5432`. No Docker, o entrevistador sobe os dois serviços juntos. Fora do Docker, a API continua em `localhost:3000` e o PostgreSQL local em `localhost:5432`.

### Estrutura de pastas

```text
src/
  auth/       login JWT
  users/      cadastro
  orders/     pedidos, DTOs e regras
  prisma/     conexão com o banco
prisma/
  schema.prisma
  seed.ts
  migrations/
docker/
  entrypoint.sh
docs/
  naporta-fluxo-arquitetura.jpg
test/
  auth.e2e-spec.ts
  orders.e2e-spec.ts
Dockerfile
docker-compose.yml
.env.test
```

## Como executar o desafio

Há dois caminhos:

1. **Docker**: recomendado para o entrevistador. Não precisa instalar Node.js nem PostgreSQL.
2. **Local**: usa Node.js e o PostgreSQL da máquina.

Nos dois casos, o primeiro passo é baixar o código.

### 1. Clonar o repositório

```bash
git clone https://github.com/MarcosRian18/DesafioLovel.git
cd DesafioLovel
```

Se o projeto veio em um `.zip`, extraia o arquivo e entre na pasta do backend.

Confira se está no lugar certo: a pasta precisa ter `package.json`, `prisma/` e, no caminho Docker, `docker-compose.yml`.

---

## Execução com Docker

### Pré-requisitos

- Git
- Docker Desktop aberto e em execução

### 2. Subir API e banco

Na pasta do projeto:

```bash
docker compose up --build
```

Esse comando baixa as imagens, instala as dependências dentro do container e sobe os dois serviços. Na primeira execução o Docker:

1. cria o banco `naPorta_orders`
2. espera o PostgreSQL ficar saudável
3. aplica as migrations
4. executa o seed
5. inicia a API

Não é necessário criar o banco nem rodar `npm install` nesse caminho.

### 3. Conferir se a API subiu

Abra [http://localhost:3000](http://localhost:3000). O navegador deve mostrar um JSON com `status: ok` e a lista de rotas.

Os testes de login e pedidos continuam no Thunder Client,insomnia ou postman, porque o navegador só faz `GET`.

Usuário de demonstração:

- e-mail: `admin@naporta.com`
- senha: `Admin@123`

### 4. Ver o banco do container

O PostgreSQL do Docker fica em `localhost:5433`, para não conflitar com um PostgreSQL local na porta `5432`.

Pelo terminal:

```bash
docker exec -it naporta-postgres psql -U postgres -d naPorta_orders
```

```sql
\dt
SELECT number, status, "deletedAt" FROM "Order";
```

Pelo pgAdmin:

- **Host:** `localhost`
- **Port:** `5433`
- **Database:** `naPorta_orders`
- **Username:** `postgres`
- **Password:** `postgres`

### 5. Encerrar

```bash
docker compose down
```

Para encerrar e apagar o volume do banco:

```bash
docker compose down -v
```

Portas usadas pelo Compose:

- API: `localhost:3000`
- PostgreSQL do Docker: `localhost:5433`

Dentro da rede do Docker, a API fala com o banco em `postgres:5432`.

---

## Execução local sem Docker

Use este caminho para rodar a API direto na máquina.

### Pré-requisitos

- Git
- Node.js 22+
- npm
- PostgreSQL 17 (ou compatível) em execução na porta `5432`

Confira as versões:

```bash
git --version
node -v
npm -v
```

### 2. Instalar as dependências

Na pasta do projeto:

```bash
npm install
```

### 3. Criar o banco no PostgreSQL

O banco precisa existir antes das migrations. No pgAdmin:

1. conecte no servidor local
2. clique com o botão direito em **Databases**
3. escolha **Create > Database**
4. use o nome `naPorta_orders`

Ou pelo `psql`:

```sql
CREATE DATABASE "naPorta_orders";
```

### 4. Configurar as variáveis de ambiente

Copie o exemplo e ajuste usuário, senha e segredo.

No Windows:

```powershell
Copy-Item .env.example .env
```

No Linux ou macOS:

```bash
cp .env.example .env
```

Conteúdo esperado:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://postgres:SUA_SENHA@localhost:5432/naPorta_orders?schema=public"
JWT_SECRET="uma-chave-com-pelo-menos-32-caracteres"
JWT_EXPIRES_IN="8h"
```

Troque `SUA_SENHA` pela senha do PostgreSQL local. O `JWT_SECRET` precisa ter no mínimo 32 caracteres. Sem isso a aplicação não inicia.

### 5. Gerar o client do Prisma

O client gerado não vai no Git. Depois do `npm install`, rode:

```bash
npx prisma generate
```

### 6. Gerar as tabelas

```bash
npx prisma migrate dev
```

Em um banco novo, esse comando cria `User`, `Order` e `OrderItem`.

### 7. Popular dados de demonstração

```bash
npx prisma db seed
```

O seed cria:

- usuário `admin@naporta.com` com senha `Admin@123`
- pedidos `NP-1001` a `NP-1005`

O `NP-1005` já entra como excluído, para demonstrar o soft delete.

### 8. Subir a API

```bash
npm run start:dev
```

A API fica disponível em [http://localhost:3000](http://localhost:3000).

### 9. Conferir se subiu

Abra [http://localhost:3000](http://localhost:3000). Deve aparecer um JSON com `status: ok`.

Sem token, a listagem de pedidos deve responder **401**:

```bash
curl http://localhost:3000/orders
```

## Como testar o fluxo completo

Use o Thunder Client, Insomnia ou `curl`.

### 1. Login

`POST /auth/sign-in`

```json
{
  "email": "admin@naporta.com",
  "password": "Admin@123"
}
```

A resposta traz `accessToken`. Nas próximas chamadas, envie:

```text
Authorization: Bearer SEU_TOKEN
```

### 2. Cadastro de outro usuário (opcional)

`POST /users/register`

```json
{
  "name": "Maria Silva",
  "email": "maria@email.com",
  "password": "Senha@123"
}
```

A senha precisa ter no mínimo 6 caracteres, com maiúscula, minúscula, número e símbolo.

### 3. Criar pedido

`POST /orders`

```json
{
  "number": "NP-2001",
  "estimatedDeliveryAt": "2026-01-10",
  "customer": {
    "name": "Maria Silva",
    "document": "12345678901"
  },
  "deliveryAddress": "Rua das Flores, 100 - São Paulo/SP",
  "items": [
    {
      "description": "Caixa térmica",
      "price": 89.9,
      "quantity": 1
    }
  ]
}
```

### 4. Listar pedidos

`GET /orders`

Retorna só pedidos ativos, do mais recente para o mais antigo.

### 5. Filtrar pedidos

Os filtros vão na URL:

| Filtro | Exemplo |
| --- | --- |
| Número | `GET /orders?number=NP-1002` |
| Status | `GET /orders?status=PENDING` |
| Período | `GET /orders?startDate=2026-01-01&endDate=2026-01-03` |
| Combinado | `GET /orders?status=PROCESSING&startDate=2026-01-02&endDate=2026-01-02` |

O período usa a data de criação (`createdAt`). Status aceitos: `PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`.

### 6. Buscar um pedido

`GET /orders/:id`

Use o `id` retornado na listagem.

### 7. Editar um pedido

`PATCH /orders/:id`

```json
{
  "status": "PROCESSING",
  "deliveryAddress": "Rua das Flores, 150 - São Paulo/SP"
}
```

Se `items` for enviado, a lista antiga é substituída pela nova.

### 8. Excluir um pedido

`DELETE /orders/:id`

A resposta é **204**. Depois disso, o pedido não aparece mais em `GET /orders` e `GET /orders/:id` responde **404**.

## Rotas

| Método | Rota | Auth | Descrição |
| --- | --- | --- | --- |
| `GET` | `/` | Pública | Status da API e lista de rotas |
| `POST` | `/users/register` | Pública | Cadastra usuário |
| `POST` | `/auth/sign-in` | Pública | Login e JWT |
| `POST` | `/orders` | Bearer | Cria pedido |
| `GET` | `/orders` | Bearer | Lista e filtra pedidos |
| `GET` | `/orders/:id` | Bearer | Busca um pedido |
| `PATCH` | `/orders/:id` | Bearer | Edita um pedido |
| `DELETE` | `/orders/:id` | Bearer | Exclusão lógica |

## Testes automatizados

A suíte usa **Vitest**. Os testes unitários ficam ao lado do código, em `*.spec.ts`. Os testes e2e ficam em `test/` e sobem a API de verdade com Supertest.

Há duas camadas:

| Camada | Comando | O que cobre |
| --- | --- | --- |
| Unitário | `npm test` | regra de negócio com Prisma, hasher e token mockados |
| E2E | `npm run test:e2e` | HTTP real, JWT, validação, banco e concorrência |

### Como executar

Os testes unitários não precisam de banco:

```bash
npm install
npx prisma generate
npm test
```

Os testes e2e usam o PostgreSQL do Docker na porta `5433` e o banco `naPorta_orders_test`, separado do banco da aplicação. Com o container `naporta-postgres` no ar:

```bash
docker compose up -d postgres
npm run test:e2e
```

O `pretest:e2e` cria o banco de teste se ele ainda não existir e aplica as migrations. As credenciais ficam em `.env.test`.

Para acompanhar os unitários enquanto desenvolve:

```bash
npm run test:watch
```

### Sintaxe

Um teste unitário monta o service pelo `Test.createTestingModule`, troca o Prisma por `vi.fn()` e afirma o resultado:

```ts
it('responde 409 quando o número do pedido já existe', async () => {
    prisma.order.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '7.10.1',
        }),
    );

    await expect(service.create(payload)).rejects.toBeInstanceOf(
        ConflictException,
    );
});
```

Um teste e2e autentica, chama a rota e confere status e banco:

```ts
it('POST /orders com o mesmo número responde 409 e não duplica o pedido', async () => {
    const payload = createOrderPayload('NP-E2E-6001');

    const first = await request(app.getHttpServer())
        .post('/orders')
        .set({ Authorization: `Bearer ${token}` })
        .send(payload);

    const second = await request(app.getHttpServer())
        .post('/orders')
        .set({ Authorization: `Bearer ${token}` })
        .send(payload);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(await prisma.order.count({ where: { number: 'NP-E2E-6001' } })).toBe(1);
});
```

A API não tem estoque. O caso equivalente no pedido é quantidade inválida: `quantity` negativa ou zero responde **400**.

### O que cada arquivo cobre

| Arquivo | Tipo | Casos |
| --- | --- | --- |
| `src/orders/orders.service.spec.ts` | unitário | criar, 409 de número duplicado, filtros, 404, soft delete, período inválido, troca de itens |
| `src/auth/auth.service.spec.ts` | unitário | login ok, usuário inexistente, senha incorreta |
| `src/users/users.service.spec.ts` | unitário | cadastro sem devolver senha, e-mail duplicado |
| `test/auth.e2e-spec.ts` | e2e | health, login, 401 sem token, cadastro, e-mail duplicado, senha fraca |
| `test/orders.e2e-spec.ts` | e2e | CRUD, filtros, soft delete, 409, concorrência, vários pedidos, quantidade/preço inválidos, UUID inválido |

### Resultados

Execução em 30/12/2026, com Node.js 22 e PostgreSQL 17 do Docker:

```text
npm test
 Test Files  3 passed (3)
      Tests  13 passed (13)

npm run test:e2e
 Test Files  2 passed (2)
      Tests  18 passed (18)
```

Total: **31 testes**, todos passando.

Os casos de pedido que o e2e confirma no banco:

- repetir `POST /orders` com o mesmo número responde **409** e mantém **1** registro
- dois `POST` simultâneos com o mesmo número geram um **201** e um **409**, com **1** registro
- três `POST` com números diferentes criam **3** pedidos
- `quantity: -2`, `quantity: 0` e `price: 0` respondem **400** e não gravam pedido

## Tratamento de erros

A API responde no formato padrão do NestJS:

```json
{
  "statusCode": 404,
  "message": "Pedido não encontrado",
  "error": "Not Found"
}
```

| Status | Quando acontece |
| --- | --- |
| `400` | Body ou query inválidos, campo extra, UUID malformado, ou `startDate` maior que `endDate` |
| `401` | Token ausente, inválido ou expirado; e-mail ou senha incorretos no login |
| `404` | Pedido inexistente ou já excluído |
| `409` | E-mail já cadastrado ou número de pedido já existente |

Regras aplicadas:

- O `ValidationPipe` global remove e rejeita campos não declarados (`whitelist` + `forbidNonWhitelisted`).
- Login com e-mail inexistente e senha errada devolve a mesma mensagem: `E-mail ou senha inválidos`.
- Número de pedido duplicado é tratado pela constraint única do banco e convertido em **409**.
- Pedido excluído é tratado como inexistente nas consultas, edições e exclusões seguintes.
- A senha nunca volta na resposta. O cadastro devolve só `id`, `name`, `email` e `createdAt`.

## Scripts úteis

```bash
docker compose up --build  # sobe API + PostgreSQL
docker compose down        # encerra os containers
npm install                # instala as dependências
npx prisma generate        # gera o client do Prisma
npx prisma migrate dev     # cria/atualiza as tabelas
npx prisma db seed         # recria os dados de demonstração
npm run start:dev          # sobe a API em modo watch
npm run build              # compila o projeto
npm run start:prod         # executa a versão compilada
npm test                   # testes unitários
npm run test:watch         # testes unitários em modo watch
npm run test:e2e           # testes e2e com banco de teste
npm run lint               # análise estática com oxlint
npx prisma studio          # abre o banco no navegador
```

No Docker, o Prisma Studio precisa apontar para a porta `5433`:

```powershell
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5433/naPorta_orders?schema=public"
npx prisma studio
```

## Modelo do pedido

| Campo | Descrição |
| --- | --- |
| `id` | Identificador UUID |
| `number` | Número único do pedido |
| `status` | Situação atual |
| `estimatedDeliveryAt` | Previsão de entrega |
| `customer.name` | Nome do cliente |
| `customer.document` | Documento do cliente |
| `deliveryAddress` | Endereço de entrega |
| `items[].description` | Descrição do item |
| `items[].price` | Preço do item |
| `items[].quantity` | Quantidade, padrão `1` |
| `createdAt` | Data de criação |

## Observações

- As rotas de `/orders` exigem JWT. Sem o header `Authorization`, a API responde **401**.
- `GET /` é público e serve só para confirmar que a API está no ar.
- `npx prisma db seed` pode ser executado de novo: o usuário admin e os pedidos do seed são atualizados pelo número/e-mail.
- Para inspecionar `deletedAt` depois de um `DELETE`, use `npx prisma studio` ou o `psql` do container.
- Se a porta `3000` já estiver em uso, encerre a API local antes de `docker compose up --build`.
