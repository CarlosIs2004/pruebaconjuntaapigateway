import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';
import { ValidationService } from './validation.service';

describe('ValidationService', () => {
  let service: ValidationService;
  let httpService: HttpService;

  const mockHttpService = {
    get: jest.fn(),
    patch: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: string) => {
      const config: Record<string, string> = {
        'VEHICULOS_API_URL': 'http://kong:8000/api/vehiculos',
        'USUARIOS_API_URL': 'http://kong:8000/api/usuarios',
        'ESPACIOS_API_URL': 'http://kong:8000/api/espacios',
        'SERVICE_JWT_TOKEN': 'test-jwt',
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ValidationService,
        { provide: HttpService, useValue: mockHttpService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ValidationService>(ValidationService);
    httpService = module.get(HttpService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateVehiculo', () => {
    it('should resolve when vehicle exists', async () => {
      mockHttpService.get.mockReturnValue(of({ status: 200 }));

      await expect(service.validateVehiculo('uuid')).resolves.toBeUndefined();
    });

    it('should throw BadRequestException when vehicle not found (404)', async () => {
      mockHttpService.get.mockReturnValue(throwError(() => ({
        response: { status: 404 },
        message: 'Not found',
      })));

      await expect(service.validateVehiculo('bad-id')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException on connection error', async () => {
      mockHttpService.get.mockReturnValue(throwError(() => new Error('ECONNREFUSED')));

      await expect(service.validateVehiculo('uuid')).rejects.toThrow(BadRequestException);
    });
  });

  describe('validateUsuario', () => {
    it('should resolve when user exists', async () => {
      mockHttpService.get.mockReturnValue(of({ status: 200 }));

      await expect(service.validateUsuario('uuid')).resolves.toBeUndefined();
    });

    it('should try persons endpoint when users endpoint returns 404', async () => {
      mockHttpService.get
        .mockReturnValueOnce(throwError(() => ({ response: { status: 404 } })))
        .mockReturnValueOnce(of({ status: 200 }));

      await expect(service.validateUsuario('uuid')).resolves.toBeUndefined();
    });

    it('should throw when both endpoints fail', async () => {
      mockHttpService.get
        .mockReturnValueOnce(throwError(() => ({ response: { status: 404 } })))
        .mockReturnValueOnce(throwError(() => ({ response: { status: 404 } })));

      await expect(service.validateUsuario('bad-id')).rejects.toThrow(BadRequestException);
    });
  });

  describe('validateEspacio', () => {
    it('should return tipo when space is available', async () => {
      mockHttpService.get.mockReturnValue(of({
        data: { estado: 'DISPONIBLE', tipo: 'AUTO' },
      }));

      const result = await service.validateEspacio('uuid');

      expect(result).toBe('AUTO');
    });

    it('should throw BadRequestException when space is not available', async () => {
      mockHttpService.get.mockReturnValue(of({
        data: { estado: 'OCUPADO', tipo: 'AUTO' },
      }));

      await expect(service.validateEspacio('uuid')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when space not found', async () => {
      mockHttpService.get.mockReturnValue(throwError(() => ({
        response: { status: 404 },
      })));

      await expect(service.validateEspacio('bad-id')).rejects.toThrow(BadRequestException);
    });
  });

  describe('fetchVehiculoData', () => {
    it('should return vehiculo data', async () => {
      mockHttpService.get.mockReturnValue(of({
        data: { tipo: 'Auto', placa: 'ABC-1234' },
      }));

      const result = await service.fetchVehiculoData('uuid');

      expect(result).toEqual({ tipo: 'Auto', placa: 'ABC-1234' });
    });

    it('should throw BadRequestException on 404', async () => {
      mockHttpService.get.mockReturnValue(throwError(() => ({
        response: { status: 404, data: { message: 'Not found' } },
      })));

      await expect(service.fetchVehiculoData('bad-id')).rejects.toThrow(BadRequestException);
    });
  });

  describe('validateCompatibilidad', () => {
    it('should not throw when types are compatible (Auto -> AUTO)', () => {
      expect(() => service.validateCompatibilidad('Auto', 'AUTO')).not.toThrow();
    });

    it('should not throw when types are compatible (Motocicleta -> MOTO)', () => {
      expect(() => service.validateCompatibilidad('Motocicleta', 'MOTO')).not.toThrow();
    });

    it('should not throw when types are compatible (Camioneta -> BUSETA)', () => {
      expect(() => service.validateCompatibilidad('Camioneta', 'BUSETA')).not.toThrow();
    });

    it('should throw when types are incompatible (Auto -> MOTO)', () => {
      expect(() => service.validateCompatibilidad('Auto', 'MOTO')).toThrow(BadRequestException);
    });

    it('should throw when types are incompatible (Motocicleta -> AUTO)', () => {
      expect(() => service.validateCompatibilidad('Motocicleta', 'AUTO')).toThrow(BadRequestException);
    });

    it('should not throw for unknown vehiculo type', () => {
      expect(() => service.validateCompatibilidad('Bicicleta', 'AUTO')).not.toThrow();
    });
  });

  describe('updateEspacioEstado', () => {
    it('should send PATCH request to update space state', async () => {
      mockHttpService.patch.mockReturnValue(of({ status: 200 }));

      await service.updateEspacioEstado('espacio-uuid', 'OCUPADO');

      expect(mockHttpService.patch).toHaveBeenCalledWith(
        'http://kong:8000/api/espacios/espacio-uuid/estado?estado=OCUPADO',
        null,
        expect.objectContaining({ headers: expect.any(Object) }),
      );
    });

    it('should not throw on error (fail-safe)', async () => {
      mockHttpService.patch.mockReturnValue(throwError(() => new Error('Connection error')));

      await expect(
        service.updateEspacioEstado('espacio-uuid', 'DISPONIBLE'),
      ).resolves.toBeUndefined();
    });
  });
});
