import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { of, throwError } from 'rxjs';

import { VehiculosService } from '../vehiculos/vehiculos.service';
import { Vehiculo } from '../vehiculos/entities/vehiculo.entity';
import { Auto } from '../vehiculos/entities/auto.entity';
import { EventPublisher } from '../vehiculos/event-publisher.service';
import { FactoryVehiculos } from '../vehiculos/factory/factory.vehiculo';

describe('VehiculosService Integration (Vehicle Lifecycle)', () => {
  let service: VehiculosService;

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
      const config: Record<string, string> = {
        'TICKETS_API_URL': 'http://tickets:3004/tickets',
        'SERVICE_JWT_TOKEN': 'test-jwt',
      };
      return config[key] ?? defaultValue;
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
    jest.clearAllMocks();
  });

  describe('Factory + Service Integration', () => {
    it('should create Auto via service and factory', async () => {
      const dto = {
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

      const factoryResult = FactoryVehiculos.crear(dto as any);
      expect(factoryResult.obtenerTipo()).toBe('Auto');

      mockRepository.findOne.mockResolvedValue(null);
      mockRepository.save.mockResolvedValue(factoryResult);

      const serviceResult = await service.create(dto as any, '127.0.0.1');
      expect(serviceResult.obtenerTipo()).toBe('Auto');
      expect(mockEventPublisher.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          accion: 'CREATE',
          entidad: 'VEHICULO',
          servicio: 'ms-vehiculos',
        }),
      );
    });
  });

  describe('Delete with ticket verification', () => {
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

    it('should delete when tickets API responds with empty', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);
      mockHttpService.get.mockReturnValue(of({ data: [] }));

      await service.remove('auto-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockAuto);
    });

    it('should delete when tickets API fails (resilience)', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuto);
      mockDataSource.query.mockResolvedValue([{ count: 0 }]);
      mockHttpService.get.mockReturnValue(
        throwError(() => new Error('Connection error')),
      );

      await service.remove('auto-uuid');

      expect(mockRepository.remove).toHaveBeenCalledWith(mockAuto);
    });
  });
});
