export function createOrderPayload(
    number: string,
    overrides: Record<string, unknown> = {},
) {
    return {
        number,
        estimatedDeliveryAt: '2026-01-10',
        customer: {
            name: 'Maria Silva',
            document: '12345678901',
        },
        deliveryAddress: 'Rua das Flores, 100 - São Paulo/SP',
        items: [
            {
                description: 'Caixa térmica',
                price: 89.9,
                quantity: 1,
            },
        ],
        ...overrides,
    };
}
