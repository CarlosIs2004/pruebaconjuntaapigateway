import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';
import { EstadoTicket, MetodoPago, Ticket, TipoVehiculo } from './entities/ticket.entity';

describe('TicketsController', () => {
  let controller: TicketsController;

  const mockTicket: Ticket = {
    idTicket: 'ticket-uuid',
    idEspacio: 'espacio-uuid',
    idUsuario: 'usuario-uuid',
    idVehiculo: 'vehiculo-uuid',
    tipoVehiculo: TipoVehiculo.AUTO,
    ccPlaca: 'ABC-1234',
    fechaHoraIngreso: new Date(),
    estadoTicket: EstadoTicket.ACTIVO,
    idEmpleado: 'empleado-uuid',
    valorRecaudado: 2.00,
    descuento: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Ticket;

  const mockTicketsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByUsuario: jest.fn(),
    findByVehiculo: jest.fn(),
    update: jest.fn(),
    cobrar: jest.fn(),
    anular: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TicketsController],
      providers: [
        { provide: TicketsService, useValue: mockTicketsService },
      ],
    }).compile();

    controller = module.get<TicketsController>(TicketsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create with request data', async () => {
      const dto = {
        idEspacio: 'espacio-uuid',
        idUsuario: 'usuario-uuid',
        idVehiculo: 'vehiculo-uuid',
        fechaHoraIngreso: '2026-07-27T10:00:00Z',
        idEmpleado: 'empleado-uuid',
      };
      const req = { user: { username: 'admin', idPerson: 'admin-uuid' } };
      mockTicketsService.create.mockResolvedValue(mockTicket);

      const result = await controller.create(dto, req);

      expect(result).toEqual(mockTicket);
      expect(mockTicketsService.create).toHaveBeenCalledWith(
        { ...dto, idEmpleado: 'empleado-uuid' },
        'admin',
      );
    });

    it('should use authenticated user as idEmpleado when not provided', async () => {
      const dto = {
        idEspacio: 'espacio-uuid',
        idUsuario: 'usuario-uuid',
        idVehiculo: 'vehiculo-uuid',
        fechaHoraIngreso: '2026-07-27T10:00:00Z',
      };
      const req = { user: { username: 'admin', idPerson: 'admin-uuid' } };
      mockTicketsService.create.mockResolvedValue(mockTicket);

      await controller.create(dto as any, req);

      expect(mockTicketsService.create).toHaveBeenCalledWith(
        expect.objectContaining({ idEmpleado: 'admin-uuid' }),
        'admin',
      );
    });
  });

  describe('findAll', () => {
    it('should return all tickets for staff', async () => {
      const req = { user: { roles: ['admin'] } };
      mockTicketsService.findAll.mockResolvedValue([mockTicket]);

      const result = await controller.findAll(req);

      expect(result).toEqual([mockTicket]);
      expect(mockTicketsService.findAll).toHaveBeenCalled();
    });

    it('should return only user tickets for cliente role', async () => {
      const req = { user: { idPerson: 'user-uuid', roles: ['cliente'] } };
      mockTicketsService.findByUsuario.mockResolvedValue([mockTicket]);

      const result = await controller.findAll(req);

      expect(result).toEqual([mockTicket]);
      expect(mockTicketsService.findByUsuario).toHaveBeenCalledWith('user-uuid');
    });
  });

  describe('findOne', () => {
    it('should return ticket for staff users', async () => {
      const req = { user: { idPerson: 'admin-uuid', roles: ['admin'] } };
      mockTicketsService.findOne.mockResolvedValue(mockTicket);

      const result = await controller.findOne(req, 'ticket-uuid');

      expect(result).toEqual(mockTicket);
    });

    it('should return ticket for the owner user', async () => {
      const req = { user: { idPerson: 'usuario-uuid', roles: ['cliente'] } };

      mockTicketsService.findOne.mockResolvedValue(mockTicket);

      const result = await controller.findOne(req, 'ticket-uuid');

      expect(result).toEqual(mockTicket);
    });

    it('should throw ForbiddenException when not owner and not staff', async () => {
      const req = { user: { idPerson: 'other-user', roles: ['cliente'] } };
      mockTicketsService.findOne.mockResolvedValue(mockTicket);

      await expect(controller.findOne(req, 'ticket-uuid')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('cobrar', () => {
    it('should call service.cobrar with payment data', async () => {
      const dto = { metodoPago: MetodoPago.TARJETA };
      const req = { user: { username: 'recaudador', idPerson: 'recaudador-uuid' } };
      mockTicketsService.cobrar.mockResolvedValue({ ...mockTicket, estadoTicket: EstadoTicket.PAGADO });

      const result = await controller.cobrar('ticket-uuid', dto, undefined, req);

      expect(mockTicketsService.cobrar).toHaveBeenCalledWith(
        'ticket-uuid',
        { ...dto, fechaHoraSalida: undefined },
        'recaudador-uuid',
        'recaudador',
      );
      expect(result.estadoTicket).toBe(EstadoTicket.PAGADO);
    });
  });

  describe('anular', () => {
    it('should call service.anular', async () => {
      const req = { user: { username: 'admin', idPerson: 'admin-uuid' } };
      mockTicketsService.anular.mockResolvedValue({ ...mockTicket, estadoTicket: EstadoTicket.ANULADO });

      const result = await controller.anular('ticket-uuid', req);

      expect(mockTicketsService.anular).toHaveBeenCalledWith('ticket-uuid', 'admin');
      expect(result.estadoTicket).toBe(EstadoTicket.ANULADO);
    });
  });

  describe('update', () => {
    it('should call service.update', async () => {
      const dto = { estadoTicket: EstadoTicket.PAGADO };
      mockTicketsService.update.mockResolvedValue({ ...mockTicket, estadoTicket: EstadoTicket.PAGADO });

      const result = await controller.update('ticket-uuid', dto);

      expect(result.estadoTicket).toBe(EstadoTicket.PAGADO);
    });
  });

  describe('remove', () => {
    it('should call service.remove', async () => {
      await controller.remove('ticket-uuid');

      expect(mockTicketsService.remove).toHaveBeenCalledWith('ticket-uuid');
    });
  });

  describe('findByVehiculo', () => {
    it('should return tickets for a vehicle', async () => {
      mockTicketsService.findByVehiculo.mockResolvedValue([mockTicket]);

      const result = await controller.findByVehiculo('vehiculo-uuid');

      expect(result).toEqual([mockTicket]);
    });
  });
});
