import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt.auth.js';

@Module({
    imports: [
        UsersModule,
        AuthenticationModule.forRootAsync({
            inject: [ConfigService],
            useFactory: (configService: ConfigService) => ({
                accessToken: {
                    key: configService.getOrThrow<string>('JWT_SECRET'),
                    ttl: (configService.get<string>('JWT_EXPIRES_IN') ?? '8h') as Duration,
                },
                refreshToken: false,
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [AuthService, JwtAuth],
})
export class AuthModule {}
