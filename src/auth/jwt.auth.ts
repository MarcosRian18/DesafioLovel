import { Injectable } from '@nestjs/common';
import {AuthenticationRegistry, JwtBearerProvider, type JwtClaims} from '@nestjs/authentication';
import type { User } from '../generated/prisma/client.js';
import { UsersService } from '../users/users.service.js';
import './auth.types.js';

@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
    constructor(
        private readonly usersService: UsersService,
        registry: AuthenticationRegistry,
    ) {
        super();
        registry.registerProvider(this);
    }

    validate({ sub }: JwtClaims) {
        return sub ? this.usersService.findById(sub) : null;
    }
}
