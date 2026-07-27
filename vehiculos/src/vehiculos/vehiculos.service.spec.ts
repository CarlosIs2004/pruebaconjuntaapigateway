import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { Repository, DataSource } from 'typeorm';
import { of, throwError } from 'rxjs';
import { VehiculosService } from './vehiculos.service';
import { Vehiculo } from './entities/vehiculo.entity';
import { Auto } from './entities/auto.entity';
import { EventPublisher } from './event-publisher.service';

describe('VehiculosService', () => {
  let service: VehiculosService;
  let repository: Repository<Vehiculo>;
  let eventPublisher: EventPublisher;
  let httpService: HttpService;
  let dataSource: DataSource;

  const mockAuto: Auto = {
    id: 'auto-uuid',
    placa: 'ABC-1234',
    marca: 'Toyota',
    modelo: 'Corolla',
    color: 'Rojo',
    anio: 2024,
    clasificacion: 'Gasolina' as any,
    numeroPuertas: 4,
    capacidadMaletero: 470,
    obtenerTipo: () => 'Auto',
  } as Auto;

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    query: jest.fn(),
  };

  const mockEventPublisher = {
    publish: jest.fn(),
  };

  const mockHttpService = {
    get: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: string) => {
      if (key === 'TICKETS_API_URL') return 'http://tickets_app:3004/tickets';
      if (key === 'SERVICE_JWT_TOKEN') return 'test-jwt-token';
      return defaultValue;
    }),
  };

  const mockDataSource = {
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiculosService,
        { provide: getRepositoryToken(Vehiculo), useValue: mockRepository },
        { provide: EventPublisher, useValue: mockEventPublisher },
        { provide: HttpService, useValue: mockHttpService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<VehiculosService>(VehiculosService);
    repository = module.get(getRepositoryToken(Vehiculo));
    eventPublisher = module.get(EventPublisher);
    httpService = module.get(HttpService);
    dataSource = module.get(DataSource);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto = {
      tipo: 'auto',
      datos: {
        placa: 'ABC-1234',
        marca: 'Toyota',
        modelo: 'Corolla',
        color: 'Rojo',
        anio: 2024,
        clasificacion: 'Gasolina',
        numeroPuertas: 4,
        capacidadMaletero: 470,
      },
    };

    it('should create a vehicle successfully', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.save.mockResolvedValue(mockAuto);

      const result = await service.create(createDto as any, '127.0.0.1');

      expect(result).toEqual(mockAuto);
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });

    it('should throw ConflictException when plate already exists', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);

      await expect(service.create(createDto as any)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return all vehicles', async () => {
      mockRepository.find.mockResolvedValue([mockAuto]);

      const result = await service.findAll();

      expect(result).toEqual([mockAuto]);
    });

    it('should filter by tipo', async () => {
      mockRepository.find.mockResolvedValue([mockAuto]);

      const result = await service.findAll('auto');

      expect(result).toEqual([mockAuto]);
      expect(mockRepository.find).toHaveBeenCalledWith({
        where: { tipo: 'Auto' },
      });
    });
  });

  describe('findOne', () => {
    it('should return a vehicle when found', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);

      const result = await service.findOne('auto-uuid');

      expect(result).toEqual(mockAuto);
    });

    it('should throw NotFoundException when vehicle not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update vehicle fields', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockRepository.query.mockResolvedValue(undefined);

      const result = await service.update('auto-uuid', { color: 'Azul' });

      expect(result).toEqual(mockAuto);
      expect(mockEventPublisher.publish).toHaveBeenCalled();
    });

    it('should throw ConflictException when updating to existing plate', async () => {
      mockRepository.findOne
        .mockResolvedValueOnce(mockAuto)
        .mockResolvedValueOnce({ ...mockAuto, id: 'other-id', placa: 'XYZ-9876' });

      await expect(
        service.update('auto-uuid', { placa: 'XYZ-9876' } as any),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove', () => {
    it('should delete vehicle when no active assignments or tickets', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);
      mockHttpService.get.mockReturnValue(of({ data: [] }));

      await service.remove('auto-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockAuto);
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({ accion: 'DELETE', entidad: 'VEHICULO' }),
      );
    });

    it('should throw ConflictException when vehicle has active assignments', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 1 }]);

      await expect(service.remove('auto-uuid')).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when vehicle has active tickets', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);
      mockHttpService.get.mockReturnValue(of({ data: [{ estadoTicket: 'activo' }] }));

      await expect(service.remove('auto-uuid')).rejects.toThrow(BadRequestException);
    });

    it('should delete vehicle when tickets API is unreachable', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);
      mockHttpService.get.mockReturnValue(throwError(() => new Error('Connection refused')));

      await service.remove('auto-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockAuto);
    });
  });
});
