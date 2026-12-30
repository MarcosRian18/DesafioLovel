import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { OrderStatus, PrismaClient } from '../src/generated/prisma/client.js';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});

const prisma = new PrismaClient({ adapter });
const passwordHasher = new PasswordHasher();

async function main() {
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

  const orders = [
    {
      number: 'NP-1001',
      status: OrderStatus.PENDING,
      customerName: 'Maria Silva',
      customerDocument: '12345678901',
      deliveryAddress: 'Rua das Flores, 100 - São Paulo/SP',
      estimatedDeliveryAt: new Date('2026-01-05'),
      createdAt: new Date('2026-01-01'),
      deletedAt: null,
      items: [
        { description: 'Caixa térmica', price: 89.9, quantity: 1 },
        { description: 'Gelo reutilizável', price: 19.5, quantity: 2 },
      ],
    },
    {
      number: 'NP-1002',
      status: OrderStatus.PROCESSING,
      customerName: 'João Souza',
      customerDocument: '98765432100',
      deliveryAddress: 'Av. Brasil, 200 - Rio de Janeiro/RJ',
      estimatedDeliveryAt: new Date('2026-01-06'),
      createdAt: new Date('2026-01-02'),
      deletedAt: null,
      items: [{ description: 'Kit higiene', price: 45.0, quantity: 1 }],
    },
    {
      number: 'NP-1003',
      status: OrderStatus.SHIPPED,
      customerName: 'Ana Lima',
      customerDocument: '11122233344',
      deliveryAddress: 'Rua A, 30 - Belo Horizonte/MG',
      estimatedDeliveryAt: new Date('2026-01-07'),
      createdAt: new Date('2026-01-03'),
      deletedAt: null,
      items: [{ description: 'Cesta básica', price: 120.0, quantity: 1 }],
    },
    {
      number: 'NP-1004',
      status: OrderStatus.DELIVERED,
      customerName: 'Carlos Mendes',
      customerDocument: '55566677788',
      deliveryAddress: 'Rua B, 40 - Curitiba/PR',
      estimatedDeliveryAt: new Date('2026-01-04'),
      createdAt: new Date('2026-01-01'),
      deletedAt: null,
      items: [{ description: 'Água 20L', price: 15.0, quantity: 3 }],
    },
    {
      number: 'NP-1005',
      status: OrderStatus.CANCELLED,
      customerName: 'Fernanda Alves',
      customerDocument: '99988877766',
      deliveryAddress: 'Rua C, 50 - Salvador/BA',
      estimatedDeliveryAt: new Date('2026-01-08'),
      createdAt: new Date('2026-01-03'),
      deletedAt: new Date('2026-01-04'),
      items: [{ description: 'Pedido cancelado', price: 30.0, quantity: 1 }],
    },
  ];

  for (const order of orders) {
    await prisma.order.upsert({
      where: { number: order.number },
      update: {
        status: order.status,
        deletedAt: order.deletedAt,
      },
      create: {
        number: order.number,
        status: order.status,
        estimatedDeliveryAt: order.estimatedDeliveryAt,
        customerName: order.customerName,
        customerDocument: order.customerDocument,
        deliveryAddress: order.deliveryAddress,
        createdAt: order.createdAt,
        deletedAt: order.deletedAt,
        items: {
          create: order.items,
        },
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });