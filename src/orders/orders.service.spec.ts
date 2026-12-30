import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { OrderStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
    const prisma = {
        order: {
            create: vi.fn(),
            findMany: vi.fn(),
            findFirst: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
        orderItem: {
            deleteMany: vi.fn(),
        },
        $transaction: vi.fn(),
    };

    let service: OrdersService;

    const order = {
        id: '11111111-1111-4111-8111-111111111111',
        number: 'NP-2001',
        status: OrderStatus.PENDING,
        estimatedDeliveryAt: new Date('2026-01-10T00:00:00.000Z'),
        customerName: 'Maria Silva',
        customerDocument: '12345678901',
        deliveryAddress: 'Rua das Flores, 100',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        deletedAt: null,
        items: [
            {
                id: '22222222-2222-4222-8222-222222222222',
                description: 'Caixa térmica',
                price: { toFixed: () => '89.90' },
                quantity: 1,
                orderId: '11111111-1111-4111-8111-111111111111',
            },
        ],
    };

    beforeEach(async () => {
        vi.resetAllMocks();
        prisma.$transaction.mockImplementation(async (callback: (tx: typeof prisma) => unknown) =>
            callback(prisma),
        );

        const moduleRef = await Test.createTestingModule({
            providers: [
                OrdersService,
                {
                    provide: PrismaService,
                    useValue: prisma,
                },
            ],
        }).compile();

        service = moduleRef.get(OrdersService);
    });

    it('cria um pedido e devolve o cliente aninhado', async () => {
        prisma.order.create.mockResolvedValue(order);

        const result = await service.create({
            number: 'NP-2001',
            estimatedDeliveryAt: '2026-01-10',
            customer: {
                name: 'Maria Silva',
                document: '12345678901',
            },
            deliveryAddress: 'Rua das Flores, 100',
            items: [{ description: 'Caixa térmica', price: 89.9 }],
        });

        expect(result.customer).toEqual({
            name: 'Maria Silva',
            document: '12345678901',
        });
        expect(result.items[0]?.price).toBe('89.90');
        expect(prisma.order.create).toHaveBeenCalledOnce();
    });

    it('responde 409 quando o número do pedido já existe', async () => {
        prisma.order.create.mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
                code: 'P2002',
                clientVersion: '7.10.1',
            }),
        );

        await expect(
            service.create({
                number: 'NP-2001',
                estimatedDeliveryAt: '2026-01-10',
                customer: {
                    name: 'Maria Silva',
                    document: '12345678901',
                },
                deliveryAddress: 'Rua das Flores, 100',
                items: [{ description: 'Caixa térmica', price: 89.9 }],
            }),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it('lista apenas pedidos ativos e aplica os filtros', async () => {
        prisma.order.findMany.mockResolvedValue([order]);

        await service.findAll({
            number: 'NP-2001',
            status: OrderStatus.PENDING,
            startDate: '2026-01-01',
            endDate: '2026-01-03',
        });

        expect(prisma.order.findMany).toHaveBeenCalledWith({
            where: {
                deletedAt: null,
                number: 'NP-2001',
                status: OrderStatus.PENDING,
                createdAt: {
                    gte: new Date('2026-01-01T00:00:00.000Z'),
                    lte: new Date('2026-01-03T23:59:59.999Z'),
                },
            },
            include: {
                items: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    });

    it('responde 404 quando o pedido não existe ou já foi excluído', async () => {
        prisma.order.findFirst.mockResolvedValue(null);

        await expect(service.findOne(order.id)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('faz exclusão lógica do pedido', async () => {
        prisma.order.updateMany.mockResolvedValue({ count: 1 });

        await service.remove(order.id);

        expect(prisma.order.updateMany).toHaveBeenCalledWith({
            where: {
                id: order.id,
                deletedAt: null,
            },
            data: {
                deletedAt: expect.any(Date),
            },
        });
    });

    it('responde 404 ao excluir um pedido inexistente ou já excluído', async () => {
        prisma.order.updateMany.mockResolvedValue({ count: 0 });

        await expect(service.remove(order.id)).rejects.toBeInstanceOf(
            NotFoundException,
        );
    });

    it('rejeita período com data inicial maior que a data final', async () => {
        await expect(
            service.findAll({
                startDate: '2026-01-10',
                endDate: '2026-01-01',
            }),
        ).rejects.toBeInstanceOf(BadRequestException);

        expect(prisma.order.findMany).not.toHaveBeenCalled();
    });

    it('substitui os itens do pedido na edição', async () => {
        prisma.order.findFirst.mockResolvedValue(order);
        prisma.orderItem.deleteMany.mockResolvedValue({ count: 1 });
        prisma.order.update.mockResolvedValue({
            ...order,
            items: [
                {
                    ...order.items[0],
                    description: 'Gelo reutilizável',
                    quantity: 2,
                },
            ],
        });

        const result = await service.update(order.id, {
            items: [
                {
                    description: 'Gelo reutilizável',
                    price: 19.5,
                    quantity: 2,
                },
            ],
        });

        expect(prisma.orderItem.deleteMany).toHaveBeenCalledWith({
            where: { orderId: order.id },
        });
        expect(result.items[0]?.description).toBe('Gelo reutilizável');
        expect(result.items[0]?.quantity).toBe(2);
    });
});

