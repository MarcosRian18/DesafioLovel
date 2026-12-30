import { IsDateString, IsEnum, IsString, MinLength, ValidateIf } from 'class-validator';
import { OrderStatus } from '../../generated/prisma/client.js';

export class ListOrdersQueryDto {
    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @MinLength(1)
    number?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsEnum(OrderStatus)
    status?: OrderStatus;

    @ValidateIf((_, value) => value !== undefined)
    @IsDateString()
    startDate?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsDateString()
    endDate?: string;
}
