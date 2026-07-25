import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket, EstadoTicket, TipoVehiculo, MetodoPago } from './entities/ticket.entity';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { CobrarTicketDto } from './dto/cobrar-ticket.dto';
import { ValidationService } from '../common/validation/validation.service';
import { TARIFAS_POR_HORA } from './tarifas.constants';
import { SseService } from '../sse/sse.service';

import { EventPublisher } from '../common/event-publisher.service';

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly ticketRepository: Repository<Ticket>,
    private readonly validationService: ValidationService,
    private readonly sseService: SseService,
    private readonly eventPublisher: EventPublisher,
  ) {}

  private validarTransicion(actual: EstadoTicket, nuevo: EstadoTicket): void {
    const transicionesValidas: Record<EstadoTicket, EstadoTicket[]> = {
      [EstadoTicket.ACTIVO]: [EstadoTicket.PAGADO, EstadoTicket.ANULADO],
      [EstadoTicket.PAGADO]: [],
      [EstadoTicket.ANULADO]: [],
    };
    const permitidos = transicionesValidas[actual];
    if (!permitidos.includes(nuevo)) {
      throw new BadRequestException(
        `Transición no permitida: de "${actual}" a "${nuevo}"`,
      );
    }
  }

  private mapTipoVehiculo(tipo: string): TipoVehiculo {
    const mapping: Record<string, TipoVehiculo> = {
      Auto: TipoVehiculo.AUTO,
      Motocicleta: TipoVehiculo.MOTO,
      Camioneta: TipoVehiculo.CAMIONETA,
    };
    return mapping[tipo] ?? TipoVehiculo.AUTO;
  }

  async create(createTicketDto: CreateTicketDto, activeUsername?: string): Promise<Ticket> {
    const [vehiculoData, espaciotipo] = await Promise.all([
      this.validationService.fetchVehiculoData(createTicketDto.idVehiculo),
      this.validationService.validateEspacio(createTicketDto.idEspacio),
      this.validationService.validateUsuario(createTicketDto.idUsuario),
      this.validationService.validateUsuario(createTicketDto.idEmpleado),
    ]);
    this.validationService.validateCompatibilidad(vehiculoData.tipo, espaciotipo);

    const tipoVehiculo = this.mapTipoVehiculo(vehiculoData.tipo);
    const tarifaInicial = TARIFAS_POR_HORA[tipoVehiculo] ?? 2.0;

    const ticket = this.ticketRepository.create({
      idEspacio: createTicketDto.idEspacio,
      idUsuario: createTicketDto.idUsuario,
      idVehiculo: createTicketDto.idVehiculo,
      tipoVehiculo,
      ccPlaca: vehiculoData.placa,
      fechaHoraIngreso: new Date(createTicketDto.fechaHoraIngreso),
      fechaHoraSalida: createTicketDto.fechaHoraSalida
        ? new Date(createTicketDto.fechaHoraSalida)
        : undefined,
      estadoTicket: createTicketDto.estadoTicket || EstadoTicket.ACTIVO,
      idEmpleado: createTicketDto.idEmpleado,
      valorRecaudado: createTicketDto.valorRecaudado ?? tarifaInicial,
    });

    const saved = await this.ticketRepository.save(ticket);
    this.sseService.emitEvent('espacio-ocupado', {
      idEspacio: saved.idEspacio,
      idTicket: saved.idTicket,
    });
    this.validationService.updateEspacioEstado(saved.idEspacio, 'OCUPADO');

    this.eventPublisher.publish({
      servicio: 'ms-tickets',
      accion: 'CREATE',
      entidad: 'TICKET',
      datos: {
        idTicket: saved.idTicket,
        idEspacio: saved.idEspacio,
        idVehiculo: saved.idVehiculo,
        idUsuario: saved.idUsuario,
        valorRecaudado: saved.valorRecaudado,
        estado: saved.estadoTicket,
      },
      usuario: activeUsername || saved.idEmpleado || 'sistema',
      ip: '127.0.0.1',
    });

    return saved;
  }

  async findAll(): Promise<Ticket[]> {
    return this.ticketRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findByUsuario(idUsuario: string): Promise<Ticket[]> {
    return this.ticketRepository.find({
      where: { idUsuario },
      order: { createdAt: 'DESC' },
    });
  }

  async findByVehiculo(idVehiculo: string): Promise<Ticket[]> {
    return this.ticketRepository.find({
      where: { idVehiculo },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Ticket> {
    const ticket = await this.ticketRepository.findOne({
      where: { idTicket: id },
    });
    if (!ticket) {
      throw new NotFoundException(`Ticket con ID "${id}" no encontrado`);
    }
    return ticket;
  }

  async update(id: string, updateTicketDto: UpdateTicketDto): Promise<Ticket> {
    const ticket = await this.findOne(id);

    if (updateTicketDto.estadoTicket) {
      this.validarTransicion(
        ticket.estadoTicket,
        updateTicketDto.estadoTicket,
      );
    }

    const updated = this.ticketRepository.merge(ticket, {
      ...updateTicketDto,
      fechaHoraSalida: updateTicketDto.fechaHoraSalida
        ? new Date(updateTicketDto.fechaHoraSalida)
        : ticket.fechaHoraSalida,
    });
    return this.ticketRepository.save(updated);
  }

  async remove(id: string): Promise<void> {
    const ticket = await this.findOne(id);
    await this.ticketRepository.remove(ticket);
  }

  async cobrar(
    id: string,
    dto: CobrarTicketDto = {},
    idRecaudador?: string,
    activeUsername?: string,
  ): Promise<Ticket> {
    const ticket = await this.findOne(id);

    if (ticket.estadoTicket !== EstadoTicket.ACTIVO) {
      throw new BadRequestException(
        `Solo se pueden cobrar tickets en estado "activo". Estado actual: "${ticket.estadoTicket}"`,
      );
    }

    const salida = dto.fechaHoraSalida
      ? new Date(dto.fechaHoraSalida)
      : new Date();
    const ingreso = new Date(ticket.fechaHoraIngreso);
    const diffMs = salida.getTime() - ingreso.getTime();

    if (diffMs <= 0) {
      throw new BadRequestException(
        'La fecha/hora de salida debe ser posterior a la de ingreso',
      );
    }

    const diffMinutos = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    const tarifa = TARIFAS_POR_HORA[ticket.tipoVehiculo] ?? 2.0;

    const diffHoras = Math.max(1, Math.ceil(diffMinutos / 60));
    const valorBase = diffHoras * tarifa;

    const descuento = dto.descuento || 0;
    const valorFinal = parseFloat(Math.max(0, valorBase - descuento).toFixed(2));

    ticket.fechaHoraSalida = salida;
    ticket.estadoTicket = EstadoTicket.PAGADO;
    ticket.valorRecaudado = valorFinal;
    ticket.metodoPago = dto.metodoPago || MetodoPago.EFECTIVO;
    ticket.descuento = descuento;
    ticket.observaciones = dto.observaciones || (null as any);
    if (idRecaudador) {
      ticket.idRecaudador = idRecaudador;
    }

    const saved = await this.ticketRepository.save(ticket);
    this.sseService.emitEvent('espacio-disponible', {
      idEspacio: saved.idEspacio,
      idTicket: saved.idTicket,
    });
    this.validationService.updateEspacioEstado(saved.idEspacio, 'DISPONIBLE');

    this.eventPublisher.publish({
      servicio: 'ms-tickets',
      accion: 'UPDATE',
      entidad: 'COBRO',
      datos: {
        idTicket: saved.idTicket,
        idEspacio: saved.idEspacio,
        idVehiculo: saved.idVehiculo,
        fechaHoraIngreso: saved.fechaHoraIngreso,
        fechaHoraSalida: saved.fechaHoraSalida,
        fechaModificacion: saved.fechaHoraSalida ? new Date(saved.fechaHoraSalida).toISOString() : new Date().toISOString(),
        valorRecaudado: saved.valorRecaudado,
        metodoPago: saved.metodoPago,
        estado: saved.estadoTicket,
      },
      usuario: activeUsername || saved.idRecaudador || saved.idEmpleado || 'sistema',
      timestamp: new Date().toISOString(),
      ip: '127.0.0.1',
    });

    return saved;
  }

  async anular(id: string, activeUsername?: string): Promise<Ticket> {
    const ticket = await this.findOne(id);

    if (ticket.estadoTicket !== EstadoTicket.ACTIVO) {
      throw new BadRequestException(
        `Solo se pueden anular tickets en estado "activo". Estado actual: "${ticket.estadoTicket}"`,
      );
    }

    ticket.estadoTicket = EstadoTicket.ANULADO;
    const saved = await this.ticketRepository.save(ticket);
    this.sseService.emitEvent('espacio-disponible', {
      idEspacio: saved.idEspacio,
      idTicket: saved.idTicket,
    });
    this.validationService.updateEspacioEstado(saved.idEspacio, 'DISPONIBLE');

    this.eventPublisher.publish({
      servicio: 'ms-tickets',
      accion: 'UPDATE',
      entidad: 'ANULACION',
      datos: {
        idTicket: saved.idTicket,
        idEspacio: saved.idEspacio,
        idVehiculo: saved.idVehiculo,
        fechaHoraIngreso: saved.fechaHoraIngreso,
        fechaModificacion: new Date().toISOString(),
        estado: saved.estadoTicket,
      },
      usuario: activeUsername || saved.idEmpleado || 'sistema',
      timestamp: new Date().toISOString(),
      ip: '127.0.0.1',
    });

    return saved;
  }
}
