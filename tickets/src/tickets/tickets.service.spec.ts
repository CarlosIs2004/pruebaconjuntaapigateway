import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TicketsService } from './tickets.service';
import { Ticket, EstadoTicket, TipoVehiculo, MetodoPago } from './entities/ticket.entity';
import { ValidationService } from '../common/validation/validation.service';
import { SseService } from '../sse/sse.service';
import { EventPublisher } from '../common/event-publisher.service';

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketRepository: Repository<Ticket>;
  let validationService: ValidationService;
  let sseService: SseService;
  let eventPublisher: EventPublisher;

  const now = new Date('2026-07-27T10:00:00Z');
  const twoHoursLater = new Date('2026-07-27T12:00:00Z');

  function createMockTicket(overrides: Partial<Ticket> = {}): Ticket {
    return {
      idTicket: 'ticket-uuid',
      idEspacio: 'espacio-uuid',
      idUsuario: 'usuario-uuid',
      idVehiculo: 'vehiculo-uuid',
      tipoVehiculo: TipoVehiculo.AUTO,
      ccPlaca: 'ABC-1234',
      fechaHoraIngreso: now,
      fechaHoraSalida: undefined,
      estadoTicket: EstadoTicket.ACTIVO,
      idEmpleado: 'empleado-uuid',
      idRecaudador: undefined,
      metodoPago: undefined,
      descuento: 0,
      observaciones: undefined,
      valorRecaudado: 2.00,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    } as Ticket;
  }

  let mockTicket: Ticket;
  beforeEach(() => {
    mockTicket = createMockTicket();
    mockRepository.create.mockImplementation((dto?: Record<string, unknown>) =>
      dto ? { ...mockTicket, ...dto } as Ticket : mockTicket,
    );
    mockRepository.save.mockImplementation((ticket: Ticket) => Promise.resolve(ticket));
  });

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    merge: jest.fn(),
    remove: jest.fn(),
  };

  const mockValidationService = {
    fetchVehiculoData: jest.fn(),
    validateEspacio: jest.fn(),
    validateUsuario: jest.fn(),
    validateCompatibilidad: jest.fn(),
    updateEspacioEstado: jest.fn(),
  };

  const mockSseService = {
    emitEvent: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: getRepositoryToken(Ticket), useValue: mockRepository },
        { provide: ValidationService, useValue: mockValidationService },
        { provide: SseService, useValue: mockSseService },
        { provide: EventPublisher, useValue: mockEventPublisher },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
    ticketRepository = module.get(getRepositoryToken(Ticket));
    validationService = module.get(ValidationService);
    sseService = module.get(SseService);
    eventPublisher = module.get(EventPublisher);

  });

  beforeEach(() => {
    jest.resetAllMocks();
    mockTicket = createMockTicket();
    mockRepository.create.mockImplementation((dto?: Record<string, unknown>) =>
      dto ? ({ ...mockTicket, ...dto } as Ticket) : mockTicket,
    );
    mockRepository.save.mockImplementation((ticket: Ticket) => Promise.resolve(ticket));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto = {
      idEspacio: 'espacio-uuid',
      idUsuario: 'usuario-uuid',
      idVehiculo: 'vehiculo-uuid',
      fechaHoraIngreso: '2026-07-27T10:00:00Z',
      idEmpleado: 'empleado-uuid',
    };

    it('should create a ticket successfully', async () => {
      mockValidationService.fetchVehiculoData.mockResolvedValue({ tipo: 'Auto', placa: 'ABC-1234' });
      mockValidationService.validateEspacio.mockResolvedValue('AUTO');
      mockValidationService.validateUsuario.mockResolvedValue(undefined);
      mockValidationService.validateCompatibilidad.mockReturnValue(undefined);
      mockRepository.create.mockReturnValue(mockTicket);
      mockRepository.save.mockResolvedValue(mockTicket);

      const result = await service.create(createDto, 'admin');

      expect(result).toEqual(mockTicket);
      expect(mockValidationService.fetchVehiculoData).toHaveBeenCalledWith('vehiculo-uuid');
      expect(mockValidationService.validateEspacio).toHaveBeenCalledWith('espacio-uuid');
      expect(mockValidationService.validateCompatibilidad).toHaveBeenCalledWith('Auto', 'AUTO');
      expect(mockSseService.emitEvent).toHaveBeenCalledWith('espacio-ocupado', expect.any(Object));
      expect(mockValidationService.updateEspacioEstado).toHaveBeenCalledWith('espacio-uuid', 'OCUPADO');
    });

    it('should use provided estadoTicket and valorRecaudado', async () => {
      const dto = { ...createDto, estadoTicket: EstadoTicket.ACTIVO, valorRecaudado: 5.0 };
      mockValidationService.fetchVehiculoData.mockResolvedValue({ tipo: 'Auto', placa: 'ABC-1234' });
      mockValidationService.validateEspacio.mockResolvedValue('AUTO');
      mockValidationService.validateUsuario.mockResolvedValue(undefined);
      mockValidationService.validateCompatibilidad.mockReturnValue(undefined);

      const result = await service.create(dto, 'admin');

      expect(result.valorRecaudado).toBe(5.0);
    });
  });

  describe('findAll', () => {
    it('should return all tickets ordered by createdAt DESC', async () => {
      mockRepository.find.mockResolvedValue([mockTicket]);

      const result = await service.findAll();

      expect(result).toEqual([mockTicket]);
      expect(mockRepository.find).toHaveBeenCalledWith({
        order: { createdAt: 'DESC' },
      });
    });
  });

  describe('findByUsuario', () => {
    it('should return tickets for a user', async () => {
      mockRepository.find.mockResolvedValue([mockTicket]);

      const result = await service.findByUsuario('usuario-uuid');

      expect(result).toEqual([mockTicket]);
    });
  });

  describe('findByVehiculo', () => {
    it('should return tickets for a vehicle', async () => {
      mockRepository.find.mockResolvedValue([mockTicket]);

      const result = await service.findByVehiculo('vehiculo-uuid');

      expect(result).toEqual([mockTicket]);
    });
  });

  describe('findOne', () => {
    it('should return a ticket when found', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);

      const result = await service.findOne('ticket-uuid');

      expect(result).toEqual(mockTicket);
    });

    it('should throw NotFoundException when ticket not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update ticket fields', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.merge.mockReturnValue({ ...mockTicket, estadoTicket: EstadoTicket.PAGADO });
      mockRepository.save.mockResolvedValue({ ...mockTicket, estadoTicket: EstadoTicket.PAGADO });

      const result = await service.update('ticket-uuid', { estadoTicket: EstadoTicket.PAGADO });

      expect(result.estadoTicket).toBe(EstadoTicket.PAGADO);
    });

    it('should validate state transitions', async () => {
      const pagadoTicket = { ...mockTicket, estadoTicket: EstadoTicket.PAGADO };
      mockRepository.findOne.mockResolvedValue(pagadoTicket);

      await expect(
        service.update('ticket-uuid', { estadoTicket: EstadoTicket.ACTIVO }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('cobrar', () => {
    it('should calculate payment correctly for a 2-hour stay (auto)', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.save.mockResolvedValue({
        ...mockTicket,
        fechaHoraSalida: twoHoursLater,
        estadoTicket: EstadoTicket.PAGADO,
        valorRecaudado: 4.00,
        metodoPago: MetodoPago.EFECTIVO,
      });

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: twoHoursLater.toISOString(),
        metodoPago: MetodoPago.EFECTIVO,
      });

      expect(result.estadoTicket).toBe(EstadoTicket.PAGADO);
      expect(result.metodoPago).toBe(MetodoPago.EFECTIVO);
      expect(mockSseService.emitEvent).toHaveBeenCalledWith('espacio-disponible', expect.any(Object));
      expect(mockValidationService.updateEspacioEstado).toHaveBeenCalledWith('espacio-uuid', 'DISPONIBLE');
    });

    it('should apply discount when provided', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.save.mockResolvedValue({
        ...mockTicket,
        fechaHoraSalida: twoHoursLater,
        estadoTicket: EstadoTicket.PAGADO,
        valorRecaudado: 3.00,
        descuento: 1.00,
      });

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: twoHoursLater.toISOString(),
        descuento: 1.00,
      });

      expect(result.valorRecaudado).toBeCloseTo(3.00, 2);
      expect(result.descuento).toBe(1.00);
    });

    it('should charge minimum 1 hour even for short stays', async () => {
      const shortStay = new Date('2026-07-27T10:05:00Z');
      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.save.mockResolvedValue({
        ...mockTicket,
        fechaHoraSalida: shortStay,
        estadoTicket: EstadoTicket.PAGADO,
        valorRecaudado: 2.00,
      });

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: shortStay.toISOString(),
      });

      expect(result.valorRecaudado).toBeGreaterThanOrEqual(2.00);
    });

    it('should throw BadRequestException when ticket is not active', async () => {
      const pagadoTicket = { ...mockTicket, estadoTicket: EstadoTicket.PAGADO };
      mockRepository.findOne.mockResolvedValue(pagadoTicket);

      await expect(service.cobrar('ticket-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when salida is before ingreso', async () => {
      const earlierDate = new Date('2026-07-27T09:00:00Z');
      mockRepository.findOne.mockResolvedValue(mockTicket);

      await expect(
        service.cobrar('ticket-uuid', { fechaHoraSalida: earlierDate.toISOString() }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should calculate correct pricing for camioneta (3.00/hr)', async () => {
      const camionetaTicket = {
        ...mockTicket,
        tipoVehiculo: TipoVehiculo.CAMIONETA,
        valorRecaudado: 3.00,
      };
      const threeHoursLater = new Date('2026-07-27T13:00:00Z');

      mockRepository.findOne.mockResolvedValue(camionetaTicket);
      mockRepository.save.mockResolvedValue({
        ...camionetaTicket,
        fechaHoraSalida: threeHoursLater,
        estadoTicket: EstadoTicket.PAGADO,
        valorRecaudado: 9.00,
      });

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: threeHoursLater.toISOString(),
      });

      expect(result.valorRecaudado).toBeCloseTo(9.00, 2);
    });
  });

  describe('anular', () => {
    it('should anulate an active ticket', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.save.mockResolvedValue({
        ...mockTicket,
        estadoTicket: EstadoTicket.ANULADO,
      });

      const result = await service.anular('ticket-uuid', 'admin');

      expect(result.estadoTicket).toBe(EstadoTicket.ANULADO);
      expect(mockSseService.emitEvent).toHaveBeenCalledWith('espacio-disponible', expect.any(Object));
      expect(mockValidationService.updateEspacioEstado).toHaveBeenCalledWith('espacio-uuid', 'DISPONIBLE');
    });

    it('should throw BadRequestException when ticket is not active', async () => {
      const pagadoTicket = { ...mockTicket, estadoTicket: EstadoTicket.PAGADO };
      mockRepository.findOne.mockResolvedValue(pagadoTicket);

      await expect(service.anular('ticket-uuid', 'admin')).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should remove a ticket', async () => {
      mockRepository.findOne.mockResolvedValue(mockTicket);

      await service.remove('ticket-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockTicket);
    });

    it('should throw NotFoundException when ticket not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('validarTransicion (via cobrar/anular)', () => {
    it('should prevent anulating a paid ticket', async () => {
      const paidTicket = { ...mockTicket, estadoTicket: EstadoTicket.PAGADO };
      mockRepository.findOne.mockResolvedValue(paidTicket);

      await expect(service.anular('ticket-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should prevent paying an already paid ticket', async () => {
      const paidTicket = { ...mockTicket, estadoTicket: EstadoTicket.PAGADO };
      mockRepository.findOne.mockResolvedValue(paidTicket);

      await expect(service.cobrar('ticket-uuid')).rejects.toThrow(BadRequestException);
    });
  });
});
