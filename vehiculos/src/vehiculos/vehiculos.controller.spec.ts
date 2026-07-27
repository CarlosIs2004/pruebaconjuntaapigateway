import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { VehiculosController } from './vehiculos.controller';
import { VehiculosService } from './vehiculos.service';
import { Vehiculo } from './entities/vehiculo.entity';
import { EventPublisher } from './event-publisher.service';

describe('VehiculosController', () => {
  let controller: VehiculosController;

  const mockService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VehiculosController],
      providers: [
        { provide: VehiculosService, useValue: mockService },
        { provide: getRepositoryToken(Vehiculo), useValue: {} },
        { provide: EventPublisher, useValue: { publish: jest.fn() } },
        { provide: HttpService, useValue: { get: jest.fn() } },
        {
          provide: ConfigService,
          useValue: { get: jest.fn(() => 'http://tickets:3004/tickets') },
        },
        { provide: DataSource, useValue: { query: jest.fn() } },
      ],
    }).compile();

    controller = module.get<VehiculosController>(VehiculosController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should call service.create with request data', async () => {
      const dto = { tipo: 'auto', datos: { placa: 'ABC-1234' }, mac: '00:1A:2B:3C:4D:5E' };
      const req = { headers: {}, ip: '127.0.0.1', user: { username: 'admin', roles: ['admin'] } };
      mockService.create.mockResolvedValue({ id: 'uuid', placa: 'ABC-1234' });

      const result = await controller.create(dto, req);

      expect(mockService.create).toHaveBeenCalledWith(dto, '127.0.0.1', '00:1A:2B:3C:4D:5E', 'admin', 'admin');
      expect(result).toEqual({ id: 'uuid', placa: 'ABC-1234' });
    });
  });

  describe('findAll', () => {
    it('should return all vehicles', async () => {
      mockService.findAll.mockResolvedValue([{ id: '1', placa: 'ABC-1234' }]);

      const result = await controller.findAll();

      expect(result).toEqual([{ id: '1', placa: 'ABC-1234' }]);
    });

    it('should filter by tipo', async () => {
      mockService.findAll.mockResolvedValue([{ id: '1', placa: 'ABC-1234' }]);

      await controller.findAll('auto');

      expect(mockService.findAll).toHaveBeenCalledWith('auto');
    });
  });

  describe('findOne', () => {
    it('should return a vehicle by id', async () => {
      mockService.findOne.mockResolvedValue({ id: 'uuid', placa: 'ABC-1234' });

      const result = await controller.findOne('uuid');

      expect(result).toEqual({ id: 'uuid', placa: 'ABC-1234' });
    });
  });

  describe('update', () => {
    it('should update vehicle', async () => {
      const dto = { color: 'Azul' };
      const req = { headers: {}, ip: '10.0.0.1', user: { username: 'admin', roles: ['admin'] } };
      mockService.update.mockResolvedValue({ id: 'uuid', color: 'Azul' });

      const result = await controller.update('uuid', dto, req);

      expect(mockService.update).toHaveBeenCalledWith('uuid', dto, '10.0.0.1', undefined, 'admin', 'admin');
      expect(result).toEqual({ id: 'uuid', color: 'Azul' });
    });
  });

  describe('remove', () => {
    it('should delete vehicle', async () => {
      const req = { headers: {}, ip: '10.0.0.1', user: { username: 'root', roles: ['root'] } };

      await controller.remove('uuid', req);

      expect(mockService.remove).toHaveBeenCalledWith('uuid', '10.0.0.1', undefined, 'root', 'root');
    });
  });
});
