import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsString, Min, MinLength, ValidateIf } from 'class-validator';

export class CreateOrderItemDto {
    @IsString()
    @MinLength(1)
    description: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    price: number;

    @ValidateIf((_, value) => value !== undefined)
    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantity?: number;
}
