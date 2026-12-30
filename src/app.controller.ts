import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';

@Controller()
export class AppController {
    @Public()
    @Get()
    getInfo() {
        return {
            name: 'naPorta Orders API',
            status: 'ok',
            message: 'API no ar. Use o Thunder Client ou outro cliente REST para testar as rotas.',
            auth: {
                signIn: 'POST /auth/sign-in',
                register: 'POST /users/register',
            },
            orders: {
                create: 'POST /orders',
                list: 'GET /orders',
                filter: 'GET /orders?number=&status=&startDate=&endDate=',
                findOne: 'GET /orders/:id',
                update: 'PATCH /orders/:id',
                remove: 'DELETE /orders/:id',
            },
        };
    }
}
