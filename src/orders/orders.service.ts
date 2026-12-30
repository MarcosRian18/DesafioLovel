import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Prisma, type Order, type OrderItem } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { ListOrdersQueryDto } from './dto/list-orders-query.dto.js';
import { UpdateOrderDto } from './dto/update-order.dto.js';

type OrderWithItems = Order & { items: OrderItem[] };

@Injectable()
export class OrdersService {
    constructor(private readonly prisma: PrismaService) {}

    async create(data: CreateOrderDto) {
        try {
            const order = await this.prisma.order.create({
                data: {
                    number: data.number,
                    status: data.status,
                    estimatedDeliveryAt: new Date(data.estimatedDeliveryAt),
                    customerName: data.customer.name,
                    customerDocument: data.customer.document,
                    deliveryAddress: data.deliveryAddress,
                    items: {
                        create: data.items.map((item) => ({
                            description: item.description,
                            price: item.price,
                            quantity: item.quantity ?? 1,
                        })),
                    },
                },
                include: {
                    items: true,
                },
            });

            return this.toOrderResponse(order);
        } catch (error) {
            this.handleUniqueNumber(error);
            throw error;
        }
    }

    async findAll(query: ListOrdersQueryDto) {
        this.ensureValidPeriod(query.startDate, query.endDate);

        const orders = await this.prisma.order.findMany({
            where: {
                deletedAt: null,
                ...(query.number ? { number: query.number } : {}),
                ...(query.status ? { status: query.status } : {}),
                ...(query.startDate || query.endDate
                    ? {
                          createdAt: {
                              ...(query.startDate
                                  ? { gte: this.toStartOfPeriod(query.startDate) }
                                  : {}),
                              ...(query.endDate
                                  ? { lte: this.toEndOfPeriod(query.endDate) }
                                  : {}),
                          },
                      }
                    : {}),
            },
            include: {
                items: true,
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        return orders.map((order) => this.toOrderResponse(order));
    }

    async findOne(id: string) {
        const order = await this.findActiveOrder(id);
        return this.toOrderResponse(order);
    }

    async update(id: string, data: UpdateOrderDto) {
        await this.findActiveOrder(id);

        try {
            const order = await this.prisma.$transaction(async (tx) => {
                if (data.items) {
                    await tx.orderItem.deleteMany({
                        where: {
                            orderId: id,
                        },
                    });
                }

                return tx.order.update({
                    where: {
                        id,
                    },
                    data: {
                        ...(data.number !== undefined ? { number: data.number } : {}),
                        ...(data.status !== undefined ? { status: data.status } : {}),
                        ...(data.estimatedDeliveryAt !== undefined
                            ? { estimatedDeliveryAt: new Date(data.estimatedDeliveryAt) }
                            : {}),
                        ...(data.customer?.name !== undefined
                            ? { customerName: data.customer.name }
                            : {}),
                        ...(data.customer?.document !== undefined
                            ? { customerDocument: data.customer.document }
                            : {}),
                        ...(data.deliveryAddress !== undefined
                            ? { deliveryAddress: data.deliveryAddress }
                            : {}),
                        ...(data.items
                            ? {
                                  items: {
                                      create: data.items.map((item) => ({
                                          description: item.description,
                                          price: item.price,
                                          quantity: item.quantity ?? 1,
                                      })),
                                  },
                              }
                            : {}),
                    },
                    include: {
                        items: true,
                    },
                });
            });

            return this.toOrderResponse(order);
        } catch (error) {
            this.handleUniqueNumber(error);
            throw error;
        }
    }

    async remove(id: string) {
        const result = await this.prisma.order.updateMany({
            where: {
                id,
                deletedAt: null,
            },
            data: {
                deletedAt: new Date(),
            },
        });

        if (result.count === 0) {
            throw new NotFoundException('Pedido não encontrado');
        }
    }

    private async findActiveOrder(id: string): Promise<OrderWithItems> {
        const order = await this.prisma.order.findFirst({
            where: {
                id,
                deletedAt: null,
            },
            include: {
                items: true,
            },
        });

        if (!order) {
            throw new NotFoundException('Pedido não encontrado');
        }

        return order;
    }

    private ensureValidPeriod(startDate?: string, endDate?: string) {
        if (!startDate || !endDate) {
            return;
        }

        if (this.toStartOfPeriod(startDate) > this.toEndOfPeriod(endDate)) {
            throw new BadRequestException(
                'A data inicial deve ser anterior ou igual à data final',
            );
        }
    }

    private toStartOfPeriod(value: string) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return new Date(`${value}T00:00:00.000Z`);
        }

        return new Date(value);
    }

    private toEndOfPeriod(value: string) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return new Date(`${value}T23:59:59.999Z`);
        }

        return new Date(value);
    }

    private handleUniqueNumber(error: unknown): void {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
        ) {
            throw new ConflictException('Já existe um pedido com este número');
        }
    }

    private toOrderResponse(order: OrderWithItems) {
        return {
            id: order.id,
            number: order.number,
            status: order.status,
            estimatedDeliveryAt: order.estimatedDeliveryAt,
            customer: {
                name: order.customerName,
                document: order.customerDocument,
            },
            deliveryAddress: order.deliveryAddress,
            items: order.items.map((item) => ({
                id: item.id,
                description: item.description,
                price: item.price.toFixed(2),
                quantity: item.quantity,
            })),
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
        };
    }
}
