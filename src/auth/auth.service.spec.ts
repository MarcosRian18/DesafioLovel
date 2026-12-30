import { UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
    const usersService = {
        findByEmail: vi.fn(),
    };
    const passwordHasher = {
        verify: vi.fn(),
    };
    const tokenService = {
        issue: vi.fn(),
    };

    let service: AuthService;

    const user = {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Admin naPorta',
        email: 'admin@naporta.com',
        passwordHash: 'hash',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    beforeEach(async () => {
        vi.resetAllMocks();

        const moduleRef = await Test.createTestingModule({
            providers: [
                AuthService,
                { provide: UsersService, useValue: usersService },
                { provide: PasswordHasher, useValue: passwordHasher },
                { provide: TokenService, useValue: tokenService },
            ],
        }).compile();

        service = moduleRef.get(AuthService);
    });

    it('emite o token quando e-mail e senha estão corretos', async () => {
        usersService.findByEmail.mockResolvedValue(user);
        passwordHasher.verify.mockResolvedValue(true);
        tokenService.issue.mockResolvedValue({
            accessToken: 'token-jwt',
            expiresIn: 28800,
        });

        const result = await service.signIn({
            email: 'admin@naporta.com',
            password: 'Admin@123',
        });

        expect(result).toEqual({
            accessToken: 'token-jwt',
            expiresIn: 28800,
        });
        expect(tokenService.issue).toHaveBeenCalledWith(user.id, {
            method: 'password',
        });
    });

    it('responde 401 quando o usuário não existe', async () => {
        usersService.findByEmail.mockResolvedValue(null);
        passwordHasher.verify.mockResolvedValue(false);

        await expect(
            service.signIn({
                email: 'naoexiste@naporta.com',
                password: 'Admin@123',
            }),
        ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('responde 401 quando a senha está incorreta', async () => {
        usersService.findByEmail.mockResolvedValue(user);
        passwordHasher.verify.mockResolvedValue(false);

        await expect(
            service.signIn({
                email: 'admin@naporta.com',
                password: 'errada',
            }),
        ).rejects.toBeInstanceOf(UnauthorizedException);

        expect(tokenService.issue).not.toHaveBeenCalled();
    });
});
