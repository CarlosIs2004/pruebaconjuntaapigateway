import { FactoryVehiculos } from './factory.vehiculo';
import { Auto } from '../entities/auto.entity';
import { Motocicleta } from '../entities/motocicleta.entity';
import { Camioneta } from '../entities/camioneta.entity';
import { CreateVehiculoDto } from '../dto/create-vehiculo.dto';

describe('FactoryVehiculos', () => {
  describe('crear', () => {
    it('should create an Auto instance when tipo is auto', () => {
      const dto: CreateVehiculoDto = {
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
      } as CreateVehiculoDto;

      const result = FactoryVehiculos.crear(dto);

      expect(result).toBeInstanceOf(Auto);
      expect(result.placa).toBe('ABC-1234');
      expect(result.marca).toBe('Toyota');
    });

    it('should create a Motocicleta instance when tipo is moto', () => {
      const dto: CreateVehiculoDto = {
        tipo: 'moto',
        datos: {
          placa: 'AB-123C',
          marca: 'Yamaha',
          modelo: 'MT-07',
          color: 'Negro',
          anio: 2023,
          clasificacion: 'Gasolina',
          tipoMoto: 'Deportivo',
        },
      } as CreateVehiculoDto;

      const result = FactoryVehiculos.crear(dto);

      expect(result).toBeInstanceOf(Motocicleta);
      expect(result.placa).toBe('AB-123C');
    });

    it('should create a Camioneta instance when tipo is camioneta', () => {
      const dto: CreateVehiculoDto = {
        tipo: 'camioneta',
        datos: {
          placa: 'XYZ-9876',
          marca: 'Chevrolet',
          modelo: 'LUV',
          color: 'Blanco',
          anio: 2022,
          clasificacion: 'Diesel',
          cabina: 'Doble',
          capacidadCarga: 1500,
        },
      } as CreateVehiculoDto;

      const result = FactoryVehiculos.crear(dto);

      expect(result).toBeInstanceOf(Camioneta);
      expect(result.placa).toBe('XYZ-9876');
    });

    it('should throw an error for unsupported tipo', () => {
      const dto: CreateVehiculoDto = {
        tipo: 'avion',
        datos: { placa: 'ZZZ-9999' },
      } as CreateVehiculoDto;

      expect(() => FactoryVehiculos.crear(dto)).toThrow('Tipo de vehículo no soportado');
    });

    it('should copy all datos properties to the created vehicle', () => {
      const dto: CreateVehiculoDto = {
        tipo: 'auto',
        datos: {
          placa: 'DEF-5678',
          marca: 'Honda',
          modelo: 'Civic',
          color: 'Azul',
          anio: 2025,
          clasificacion: 'Hibrido',
          numeroPuertas: 4,
          capacidadMaletero: 420,
        },
      } as CreateVehiculoDto;

      const result = FactoryVehiculos.crear(dto) as Auto;

      expect(result.placa).toBe('DEF-5678');
      expect(result.marca).toBe('Honda');
      expect(result.modelo).toBe('Civic');
      expect(result.color).toBe('Azul');
      expect(result.anio).toBe(2025);
      expect(result.clasificacion).toBe('Hibrido');
      expect(result.numeroPuertas).toBe(4);
      expect(result.capacidadMaletero).toBe(420);
    });
  });
});
