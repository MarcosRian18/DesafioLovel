import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import { SignInDto } from './dto/sign-in.dto.js';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly passwordHasher: PasswordHasher,
        private readonly tokenService: TokenService,
    ) {}

    async signIn(signInDto: SignInDto) {
        const user = await this.usersService.findByEmail(signInDto.email);
        const isPasswordValid = await this.passwordHasher.verify(
            signInDto.password,
            user?.passwordHash,
        );

        if (!user || !isPasswordValid) {
            throw new UnauthorizedException('E-mail ou senha inválidos');
        }

        return this.tokenService.issue(user.id, {
            method: 'password',
        });
    }
}
