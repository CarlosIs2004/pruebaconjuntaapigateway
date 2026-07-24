import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';

export enum EstadoTicket {
  ACTIVO = 'activo',
  PAGADO = 'pagado',
  ANULADO = 'anulado',
}

export enum TipoVehiculo {
  AUTO = 'auto',
  MOTO = 'moto',
  CAMIONETA = 'camioneta',
  BUS = 'bus',
  BICICLETA = 'bicicleta',
}


export enum MetodoPago {
  EFECTIVO = 'efectivo',
  TARJETA = 'tarjeta',
  TRANSFERENCIA = 'transferencia',
  OTRO = 'otro',
}

@Entity('tickets')
export class Ticket {
  @ApiProperty({ description: 'ID único del ticket' })
  @PrimaryGeneratedColumn('uuid')
  idTicket: string;

  @ApiProperty({ description: 'ID del espacio asignado' })
  @Column({ name: 'id_espacio', type: 'varchar', length: 50 })
  idEspacio: string;

  @ApiProperty({ description: 'ID del usuario (cédula/RUC)' })
  @Column({ name: 'id_usuario', type: 'varchar', length: 50 })
  idUsuario: string;

  @ApiProperty({ description: 'ID del vehículo' })
  @Column({ name: 'id_vehiculo', type: 'varchar', length: 50 })
  idVehiculo: string;

  @ApiProperty({ description: 'Tipo de vehículo', enum: TipoVehiculo })
  @Column({
    name: 'tipo_vehiculo',
    type: 'enum',
    enum: TipoVehiculo,
  })
  tipoVehiculo: TipoVehiculo;

  @ApiProperty({
    description: 'Cédula y/o placa del vehículo',
    required: false,
  })
  @Column({ name: 'cc_placa', type: 'varchar', length: 20, nullable: true })
  ccPlaca: string;

  @ApiProperty({ description: 'Fecha y hora de ingreso' })
  @Column({ name: 'fecha_hora_ingreso', type: 'timestamp' })
  fechaHoraIngreso: Date;

  @ApiProperty({ description: 'Fecha y hora de salida', required: false })
  @Column({ name: 'fecha_hora_salida', type: 'timestamp', nullable: true })
  fechaHoraSalida: Date;

  @ApiProperty({ description: 'Estado del ticket', enum: EstadoTicket })
  @Column({
    name: 'estado_ticket',
    type: 'enum',
    enum: EstadoTicket,
    default: EstadoTicket.ACTIVO,
  })
  estadoTicket: EstadoTicket;

  @ApiProperty({ description: 'ID del empleado que registró (sesión)' })
  @Column({ name: 'id_empleado', type: 'varchar', length: 50 })
  idEmpleado: string;

  @ApiProperty({ description: 'ID del recaudador que cobró', required: false })
  @Column({ name: 'id_recaudador', type: 'varchar', length: 50, nullable: true })
  idRecaudador: string;

  @ApiProperty({ description: 'Método de pago utilizado', enum: MetodoPago, required: false })
  @Column({
    name: 'metodo_pago',
    type: 'enum',
    enum: MetodoPago,
    nullable: true,
  })
  metodoPago: MetodoPago;

  @ApiProperty({ description: 'Descuento aplicado', required: false })
  @Column({
    name: 'descuento',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0.00,
    nullable: true,
  })
  descuento: number;

  @ApiProperty({ description: 'Observaciones del cobro', required: false })
  @Column({ name: 'observaciones', type: 'text', nullable: true })
  observaciones: string;

  @ApiProperty({
    description: 'Valor recaudado (según tipo vehículo y tipo espacio)',
    required: false,
  })
  @Column({
    name: 'valor_recaudado',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  valorRecaudado: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
