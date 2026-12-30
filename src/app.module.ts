import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
    imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule, UsersModule, OrdersModule, PrismaModule],
    controllers: [AppController],
    providers: [],
})
export class AppModule {}
