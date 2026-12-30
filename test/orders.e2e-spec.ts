import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './helpers/create-app.js';
import { createOrderPayload } from './helpers/order-payload.js';

describe('Orders (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let token: string;

    beforeAll(async () => {
        app = await createTestApp();
        prisma = app.get(PrismaService);

        const passwordHasher = new PasswordHasher();
        const passwordHash = await passwordHasher.hash('Admin@123');

        await prisma.user.upsert({
            where: { email: 'admin@naporta.com' },
            update: { passwordHash },
            create: {
                name: 'Admin naPorta',
                email: 'admin@naporta.com',
                passwordHash,
            },
        });

        const login = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'admin@naporta.com',
                password: 'Admin@123',
            });

        token = login.body.accessToken as string;
    });

    beforeEach(async () => {
        await prisma.orderItem.deleteMany();
        await prisma.order.deleteMany();
    });

    afterAll(async () => {
        await prisma.orderItem.deleteMany();
        await prisma.order.deleteMany();
        await app.close();
    });

    function authorized() {
        return {
            Authorization: `Bearer ${token}`,
        };
    }

    it('POST /orders cria um pedido autenticado', async () => {
        const response = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-1001'));

        expect(response.status).toBe(201);
        expect(response.body.number).toBe('NP-E2E-1001');
        expect(response.body.customer).toEqual({
            name: 'Maria Silva',
            document: '12345678901',
        });
        expect(response.body.items[0]?.price).toBe('89.90');
    });

    it('GET /orders lista só pedidos ativos e permite filtrar', async () => {
        await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-2001', { status: 'PENDING' }));

        const processing = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-2002', { status: 'PROCESSING' }));

        await request(app.getHttpServer())
            .delete(`/orders/${processing.body.id}`)
            .set(authorized());

        const list = await request(app.getHttpServer())
            .get('/orders')
            .set(authorized());

        expect(list.status).toBe(200);
        expect(list.body).toHaveLength(1);
        expect(list.body[0].number).toBe('NP-E2E-2001');

        const filtered = await request(app.getHttpServer())
            .get('/orders')
            .query({ number: 'NP-E2E-2001', status: 'PENDING' })
            .set(authorized());

        expect(filtered.status).toBe(200);
        expect(filtered.body).toHaveLength(1);
        expect(filtered.body[0].number).toBe('NP-E2E-2001');
    });

    it('GET /orders filtra por período e rejeita intervalo invertido', async () => {
        await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-3001'));

        const today = new Date().toISOString().slice(0, 10);

        const inPeriod = await request(app.getHttpServer())
            .get('/orders')
            .query({ startDate: today, endDate: today })
            .set(authorized());

        expect(inPeriod.status).toBe(200);
        expect(inPeriod.body).toHaveLength(1);

        const invalidPeriod = await request(app.getHttpServer())
            .get('/orders')
            .query({ startDate: '2026-01-10', endDate: '2026-01-01' })
            .set(authorized());

        expect(invalidPeriod.status).toBe(400);
    });

    it('PATCH /orders/:id edita status, endereço e itens', async () => {
        const created = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-4001'));

        const response = await request(app.getHttpServer())
            .patch(`/orders/${created.body.id}`)
            .set(authorized())
            .send({
                status: 'PROCESSING',
                deliveryAddress: 'Rua das Flores, 150 - São Paulo/SP',
                items: [
                    {
                        description: 'Gelo reutilizável',
                        price: 19.5,
                        quantity: 2,
                    },
                ],
            });

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('PROCESSING');
        expect(response.body.deliveryAddress).toBe(
            'Rua das Flores, 150 - São Paulo/SP',
        );
        expect(response.body.items).toHaveLength(1);
        expect(response.body.items[0].description).toBe('Gelo reutilizável');
        expect(response.body.items[0].quantity).toBe(2);
    });

    it('DELETE /orders/:id faz exclusão lógica', async () => {
        const created = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(createOrderPayload('NP-E2E-5001'));

        const removed = await request(app.getHttpServer())
            .delete(`/orders/${created.body.id}`)
            .set(authorized());

        expect(removed.status).toBe(204);

        const found = await request(app.getHttpServer())
            .get(`/orders/${created.body.id}`)
            .set(authorized());

        expect(found.status).toBe(404);

        const stored = await prisma.order.findUnique({
            where: { id: created.body.id },
        });

        expect(stored?.deletedAt).toBeInstanceOf(Date);
    });

    it('POST /orders com o mesmo número responde 409 e não duplica o pedido', async () => {
        const payload = createOrderPayload('NP-E2E-6001');

        const first = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(payload);

        const second = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(payload);

        expect(first.status).toBe(201);
        expect(second.status).toBe(409);

        const stored = await prisma.order.count({
            where: { number: 'NP-E2E-6001' },
        });

        expect(stored).toBe(1);
    });

    it('dois POST simultâneos com o mesmo número criam só um pedido', async () => {
        const payload = createOrderPayload('NP-E2E-7001');

        const [first, second] = await Promise.all([
            request(app.getHttpServer())
                .post('/orders')
                .set(authorized())
                .send(payload),
            request(app.getHttpServer())
                .post('/orders')
                .set(authorized())
                .send(payload),
        ]);

        const statuses = [first.status, second.status].sort(
            (left, right) => left - right,
        );

        expect(statuses).toEqual([201, 409]);

        const stored = await prisma.order.count({
            where: { number: 'NP-E2E-7001' },
        });

        expect(stored).toBe(1);
    });

    it('vários POST com números diferentes criam todos os pedidos', async () => {
        const responses = await Promise.all(
            ['NP-E2E-8001', 'NP-E2E-8002', 'NP-E2E-8003'].map((number) =>
                request(app.getHttpServer())
                    .post('/orders')
                    .set(authorized())
                    .send(createOrderPayload(number)),
            ),
        );

        expect(responses.every((response) => response.status === 201)).toBe(
            true,
        );

        const stored = await prisma.order.count({
            where: {
                number: {
                    in: ['NP-E2E-8001', 'NP-E2E-8002', 'NP-E2E-8003'],
                },
            },
        });

        expect(stored).toBe(3);
    });

    it('POST /orders responde 400 com quantidade negativa, zero ou preço inválido', async () => {
        const negativeQuantity = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(
                createOrderPayload('NP-E2E-9001', {
                    items: [
                        {
                            description: 'Caixa térmica',
                            price: 89.9,
                            quantity: -2,
                        },
                    ],
                }),
            );

        const zeroQuantity = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(
                createOrderPayload('NP-E2E-9002', {
                    items: [
                        {
                            description: 'Caixa térmica',
                            price: 89.9,
                            quantity: 0,
                        },
                    ],
                }),
            );

        const invalidPrice = await request(app.getHttpServer())
            .post('/orders')
            .set(authorized())
            .send(
                createOrderPayload('NP-E2E-9003', {
                    items: [
                        {
                            description: 'Caixa térmica',
                            price: 0,
                            quantity: 1,
                        },
                    ],
                }),
            );

        expect(negativeQuantity.status).toBe(400);
        expect(zeroQuantity.status).toBe(400);
        expect(invalidPrice.status).toBe(400);

        const stored = await prisma.order.count();
        expect(stored).toBe(0);
    });

    it('GET /orders/:id responde 400 com UUID inválido e 404 quando o pedido não existe', async () => {
        const invalidId = await request(app.getHttpServer())
            .get('/orders/id-invalido')
            .set(authorized());

        const missing = await request(app.getHttpServer())
            .get('/orders/11111111-1111-4111-8111-111111111111')
            .set(authorized());

        expect(invalidId.status).toBe(400);
        expect(missing.status).toBe(404);
    });
});
