import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsDateString,
  IsEnum,
  IsNumber,
  Min,
  IsString,
} from 'class-validator';
import { MetodoPago } from '../entities/ticket.entity';

export class CobrarTicketDto {
  @ApiPropertyOptional({ description: 'Fecha y hora de salida (ISO string)' })
  @IsDateString()
  @IsOptional()
  fechaHoraSalida?: string;

  @ApiPropertyOptional({ description: 'Método de pago', enum: MetodoPago, default: MetodoPago.EFECTIVO })
  @IsEnum(MetodoPago)
  @IsOptional()
  metodoPago?: MetodoPago;

  @ApiPropertyOptional({ description: 'Monto de descuento a aplicar' })
  @IsNumber()
  @Min(0)
  @IsOptional()
  descuento?: number;

  @ApiPropertyOptional({ description: 'Observaciones o notas del cobro' })
  @IsString()
  @IsOptional()
  observaciones?: string;
}
