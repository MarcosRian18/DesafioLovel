import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './helpers/create-app.js';

describe('Auth e usuários (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;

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
    });

    afterAll(async () => {
        await prisma.user.deleteMany({
            where: {
                email: {
                    not: 'admin@naporta.com',
                },
            },
        });
        await app.close();
    });

    it('GET / responde 200 sem autenticação', async () => {
        const response = await request(app.getHttpServer()).get('/');

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('ok');
    });

    it('POST /auth/sign-in devolve o token com credenciais válidas', async () => {
        const response = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'admin@naporta.com',
                password: 'Admin@123',
            });

        expect(response.status).toBe(200);
        expect(response.body.accessToken).toEqual(expect.any(String));
    });

    it('POST /auth/sign-in responde 401 com senha inválida', async () => {
        const response = await request(app.getHttpServer())
            .post('/auth/sign-in')
            .send({
                email: 'admin@naporta.com',
                password: 'SenhaErrada@1',
            });

        expect(response.status).toBe(401);
        expect(response.body.message).toBe('E-mail ou senha inválidos');
    });

    it('GET /orders responde 401 sem token', async () => {
        const response = await request(app.getHttpServer()).get('/orders');

        expect(response.status).toBe(401);
    });

    it('GET /orders responde 401 com token inválido', async () => {
        const response = await request(app.getHttpServer())
            .get('/orders')
            .set('Authorization', 'Bearer token-invalido');

        expect(response.status).toBe(401);
    });

    it('POST /users/register cadastra um usuário sem devolver a senha', async () => {
        const email = `maria.${Date.now()}@email.com`;

        const response = await request(app.getHttpServer())
            .post('/users/register')
            .send({
                name: 'Maria Silva',
                email,
                password: 'Senha@123',
            });

        expect(response.status).toBe(201);
        expect(response.body.email).toBe(email);
        expect(response.body.password).toBeUndefined();
        expect(response.body.passwordHash).toBeUndefined();
    });

    it('POST /users/register responde 409 quando o e-mail já existe', async () => {
        const response = await request(app.getHttpServer())
            .post('/users/register')
            .send({
                name: 'Admin naPorta',
                email: 'admin@naporta.com',
                password: 'Admin@123',
            });

        expect(response.status).toBe(409);
    });

    it('POST /users/register responde 400 com senha fraca', async () => {
        const response = await request(app.getHttpServer())
            .post('/users/register')
            .send({
                name: 'Maria Silva',
                email: 'fraca@email.com',
                password: '123456',
            });

        expect(response.status).toBe(400);
    });
});
