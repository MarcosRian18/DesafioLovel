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
Dockerfile
docker-compose.yml
```

## Execução recomendada com Docker

Este é o caminho mais simples para o entrevistador: não precisa instalar Node.js nem PostgreSQL na máquina.

### Pré-requisitos

- Docker Desktop em execução

### Subir a aplicação

Na pasta `lovel-back-end`:

```bash
docker compose up --build
```

Na primeira execução o Docker:

1. sobe o PostgreSQL
2. espera o banco ficar saudável
3. aplica as migrations
4. executa o seed
5. inicia a API

Quando o log mostrar que a API iniciou, abra [http://localhost:3000](http://localhost:3000). O navegador deve mostrar um JSON com `status: ok` e a lista de rotas. Os testes de login e pedidos continuam no Thunder Client, porque o navegador só faz `GET`.

Usuário de demonstração:

- e-mail: `admin@naporta.com`
- senha: `Admin@123`

Para encerrar:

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

A porta `5433` evita conflito com um PostgreSQL local que já esteja em `5432`. Dentro da rede do Docker, a API fala com o banco em `postgres:5432`.

## Execução local sem Docker

Use este caminho se quiser rodar a API direto na máquina.

### Pré-requisitos

- Node.js 22+
- npm
- PostgreSQL 17 (ou compatível) em execução na porta `5432`

### Passo a passo

Todos os comandos abaixo devem ser rodados na pasta `lovel-back-end`.

### 1. Instalar as dependências

```bash
npm install
```

### 2. Criar o banco no PostgreSQL

No pgAdmin, ou no `psql`, crie o banco:

```sql
CREATE DATABASE "naPorta_orders";
```

### 3. Configurar as variáveis de ambiente

Copie o exemplo e ajuste usuário, senha e segredo:

```bash
copy .env.example .env
```

No PowerShell, o mesmo arquivo pode ser criado com:

```powershell
Copy-Item .env.example .env
```

Conteúdo esperado:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://postgres:SUA_SENHA@localhost:5432/naPorta_orders?schema=public"
JWT_SECRET="uma-chave-com-pelo-menos-32-caracteres"
JWT_EXPIRES_IN="8h"
```

O `JWT_SECRET` precisa ter no mínimo 32 caracteres. Sem isso a aplicação não inicia.

### 4. Gerar as tabelas

```bash
npx prisma migrate dev
```

Se o Prisma pedir um nome para a migration e o banco já estiver atualizado, pode confirmar. Em um banco novo, esse comando cria `User`, `Order` e `OrderItem`.

### 5. Popular dados de demonstração

```bash
npx prisma db seed
```

O seed cria:

- usuário `admin@naporta.com` com senha `Admin@123`
- pedidos `NP-1001` a `NP-1005`

O `NP-1005` já entra como excluído, para demonstrar o soft delete.

### 6. Subir a API

```bash
npm run start:dev
```

A API fica disponível em [http://localhost:3000](http://localhost:3000).

### 7. Conferir se subiu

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
| `POST` | `/users/register` | Pública | Cadastra usuário |
| `POST` | `/auth/sign-in` | Pública | Login e JWT |
| `POST` | `/orders` | Bearer | Cria pedido |
| `GET` | `/orders` | Bearer | Lista e filtra pedidos |
| `GET` | `/orders/:id` | Bearer | Busca um pedido |
| `PATCH` | `/orders/:id` | Bearer | Edita um pedido |
| `DELETE` | `/orders/:id` | Bearer | Exclusão lógica |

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
npm run start:dev          # sobe a API em modo watch
npm run build              # compila o projeto
npm run start:prod         # executa a versão compilada
npm test                   # testes unitários
npm run lint               # análise estática com oxlint
npx prisma db seed         # recria os dados de demonstração
npx prisma studio          # abre o banco no navegador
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
- `npx prisma db seed` pode ser executado de novo: o usuário admin e os pedidos do seed são atualizados pelo número/e-mail.
- Para inspecionar `deletedAt` depois de um `DELETE`, use `npx prisma studio`.
- Se a porta `3000` já estiver em uso, encerre a API local antes de `docker compose up --build`.
