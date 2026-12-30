import { ConflictException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
    const prisma = {
        user: {
            findUnique: vi.fn(),
            create: vi.fn(),
        },
    };
    const passwordHasher = {
        hash: vi.fn(),
    };

    let service: UsersService;

    const user = {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Maria Silva',
        email: 'maria@email.com',
        passwordHash: 'hash',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    beforeEach(async () => {
        vi.resetAllMocks();

        const moduleRef = await Test.createTestingModule({
            providers: [
                UsersService,
                { provide: PrismaService, useValue: prisma },
                { provide: PasswordHasher, useValue: passwordHasher },
            ],
        }).compile();

        service = moduleRef.get(UsersService);
    });

    it('cadastra o usuário e não devolve a senha', async () => {
        prisma.user.findUnique.mockResolvedValue(null);
        passwordHasher.hash.mockResolvedValue('hash');
        prisma.user.create.mockResolvedValue(user);

        const result = await service.createUser({
            name: 'Maria Silva',
            email: 'maria@email.com',
            password: 'Senha@123',
        });

        expect(result).toEqual({
            id: user.id,
            name: user.name,
            email: user.email,
            createdAt: user.createdAt,
        });
        expect(result).not.toHaveProperty('passwordHash');
        expect(result).not.toHaveProperty('password');
    });

    it('responde 409 quando o e-mail já está cadastrado', async () => {
        prisma.user.findUnique.mockResolvedValue(user);

        await expect(
            service.createUser({
                name: 'Maria Silva',
                email: 'maria@email.com',
                password: 'Senha@123',
            }),
        ).rejects.toBeInstanceOf(ConflictException);

        expect(prisma.user.create).not.toHaveBeenCalled();
    });
});
