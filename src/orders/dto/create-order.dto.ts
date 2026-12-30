import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsDateString,
    IsEnum,
    IsString,
    MinLength,
    ValidateIf,
    ValidateNested,
} from 'class-validator';
import { OrderStatus } from '../../generated/prisma/client.js';
import { CreateOrderItemDto } from './create-order-item.dto.js';
import { CustomerDto } from './customer.dto.js';

export class CreateOrderDto {
    @IsString()
    @MinLength(1)
    number: string;

    @IsDateString()
    estimatedDeliveryAt: string;

    @ValidateNested()
    @Type(() => CustomerDto)
    customer: CustomerDto;

    @IsString()
    @MinLength(1)
    deliveryAddress: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateOrderItemDto)
    items: CreateOrderItemDto[];

    @ValidateIf((_, value) => value !== undefined)
    @IsEnum(OrderStatus)
    status?: OrderStatus;
}
