import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TicketsService } from '../tickets/tickets.service';
import { Ticket, EstadoTicket, TipoVehiculo, MetodoPago } from '../tickets/entities/ticket.entity';
import { ValidationService } from '../common/validation/validation.service';
import { SseService } from '../sse/sse.service';
import { EventPublisher } from '../common/event-publisher.service';

describe('TicketsService Integration (Full Lifecycle)', () => {
  let service: TicketsService;
  let ticketRepository: Repository<Ticket>;
  let validationService: ValidationService;
  let sseService: SseService;
  let eventPublisher: EventPublisher;

  const now = new Date('2026-07-27T08:00:00Z');

  function createMockTicket(overrides: Partial<Ticket> = {}): Ticket {
    return {
      idTicket: 'ticket-uuid',
      idEspacio: 'espacio-uuid',
      idUsuario: 'usuario-uuid',
      idVehiculo: 'vehiculo-uuid',
      tipoVehiculo: TipoVehiculo.AUTO,
      ccPlaca: 'ABC-1234',
      fechaHoraIngreso: now,
      estadoTicket: EstadoTicket.ACTIVO,
      idEmpleado: 'empleado-uuid',
      valorRecaudado: 2.00,
      descuento: 0,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    } as Ticket;
  }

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

    jest.resetAllMocks();
  });

  it('full lifecycle: create -> cobrar -> anular', async () => {
    const mockTicket = createMockTicket();
    const oneHourLater = new Date('2026-07-27T09:00:00Z');

    mockValidationService.fetchVehiculoData.mockResolvedValue({ tipo: 'Auto', placa: 'ABC-1234' });
    mockValidationService.validateEspacio.mockResolvedValue('AUTO');
    mockValidationService.validateUsuario.mockResolvedValue(undefined);
    mockValidationService.validateCompatibilidad.mockReturnValue(undefined);
    mockRepository.create.mockReturnValue(mockTicket);
    mockRepository.save.mockResolvedValue(mockTicket);

    const created = await service.create({
      idEspacio: 'espacio-uuid',
      idUsuario: 'usuario-uuid',
      idVehiculo: 'vehiculo-uuid',
      fechaHoraIngreso: '2026-07-27T08:00:00Z',
      idEmpleado: 'empleado-uuid',
    }, 'admin');
    expect(created.idTicket).toBe('ticket-uuid');

    mockRepository.findOne.mockResolvedValue(createMockTicket());
    mockRepository.save.mockResolvedValue(createMockTicket({
      estadoTicket: EstadoTicket.PAGADO,
      fechaHoraSalida: oneHourLater,
    }));

    const cobrado = await service.cobrar('ticket-uuid', {
      fechaHoraSalida: oneHourLater.toISOString(),
    }, 'cajero1');
    expect(cobrado.estadoTicket).toBe(EstadoTicket.PAGADO);

    mockRepository.findOne.mockResolvedValue(createMockTicket({
      estadoTicket: EstadoTicket.PAGADO,
    }));

    await expect(
      service.anular('ticket-uuid', 'admin'),
    ).rejects.toThrow('Solo se pueden anular tickets en estado "activo"');
  });

  describe('Pricing Edge Cases', () => {
    it('should calculate moto pricing correctly (1.00/hr)', async () => {
      const later = new Date('2026-07-27T10:30:00Z');
      const motoTicket = createMockTicket({
        tipoVehiculo: TipoVehiculo.MOTO,
        valorRecaudado: 1.00,
      });

      mockRepository.findOne.mockResolvedValue(motoTicket);
      mockRepository.save.mockImplementation((ticket: Ticket) => Promise.resolve(ticket));

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: later.toISOString(),
      });

      expect(result.valorRecaudado).toBeCloseTo(3.00, 2);
    });

    it('should handle discount where total would be 0', async () => {
      const mockTicket = createMockTicket();
      const later = new Date('2026-07-27T09:00:00Z');

      mockRepository.findOne.mockResolvedValue(mockTicket);
      mockRepository.save.mockImplementation((ticket: Ticket) => Promise.resolve(ticket));

      const result = await service.cobrar('ticket-uuid', {
        fechaHoraSalida: later.toISOString(),
        descuento: 2.00,
      });

      expect(result.valorRecaudado).toBe(0);
      expect(result.descuento).toBe(2.00);
    });
  });
});
