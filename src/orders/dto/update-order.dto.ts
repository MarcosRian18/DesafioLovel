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

export class UpdateCustomerDto {
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MinLength(1)
    name?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MinLength(1)
    document?: string;
}

export class UpdateOrderDto {
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MinLength(1)
    number?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsDateString()
    estimatedDeliveryAt?: string;

    @ValidateIf((_, value) => value !== undefined)
    @ValidateNested()
    @Type(() => UpdateCustomerDto)
    customer?: UpdateCustomerDto;

    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MinLength(1)
    deliveryAddress?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateOrderItemDto)
    items?: CreateOrderItemDto[];

    @ValidateIf((_, value) => value !== undefined)
    @IsEnum(OrderStatus)
    status?: OrderStatus;
}
