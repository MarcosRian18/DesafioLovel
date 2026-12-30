import { IsString, MinLength } from 'class-validator';

export class CustomerDto {
    @IsString()
    @MinLength(1)
    name: string;

    @IsString()
    @MinLength(1)
    document: string;
}
