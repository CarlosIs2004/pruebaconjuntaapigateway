import { TARIFAS_POR_HORA } from './tarifas.constants';

describe('TARIFAS_POR_HORA', () => {
  it('should have correct hourly rates for all vehicle types', () => {
    expect(TARIFAS_POR_HORA.auto).toBe(2.00);
    expect(TARIFAS_POR_HORA.moto).toBe(1.00);
    expect(TARIFAS_POR_HORA.camioneta).toBe(3.00);
    expect(TARIFAS_POR_HORA.bus).toBe(5.00);
    expect(TARIFAS_POR_HORA.bicicleta).toBe(0.50);
  });

  it('should have all expected vehicle types', () => {
    const expectedTypes = ['auto', 'moto', 'camioneta', 'bus', 'bicicleta'];
    expectedTypes.forEach(type => {
      expect(TARIFAS_POR_HORA).toHaveProperty(type);
    });
  });

  it('should have exactly 5 vehicle types', () => {
    expect(Object.keys(TARIFAS_POR_HORA)).toHaveLength(5);
  });

  it('should have positive rates for all types', () => {
    Object.values(TARIFAS_POR_HORA).forEach(rate => {
      expect(rate).toBeGreaterThan(0);
    });
  });

  it('should have moto as the cheapest motorized vehicle', () => {
    const motorized = ['auto', 'moto', 'camioneta'];
    const motoRate = TARIFAS_POR_HORA.moto;
    motorized.forEach(type => {
      expect(TARIFAS_POR_HORA[type]).toBeGreaterThanOrEqual(motoRate);
    });
  });

  it('pricing calculation: 3 hours auto = 6.00', () => {
    const horas = 3;
    const total = horas * TARIFAS_POR_HORA.auto;
    expect(total).toBe(6.00);
  });

  it('pricing calculation: 5 hours camioneta = 15.00', () => {
    const horas = 5;
    const total = horas * TARIFAS_POR_HORA.camioneta;
    expect(total).toBe(15.00);
  });

  it('pricing calculation: 2 hours moto with 0.50 discount = 1.50', () => {
    const horas = 2;
    const descuento = 0.50;
    const total = Math.max(0, horas * TARIFAS_POR_HORA.moto - descuento);
    expect(total).toBe(1.50);
  });

  it('pricing calculation: minimum 1 hour charge for short stay', () => {
    const horas = Math.max(1, Math.ceil(0.25));
    const total = horas * TARIFAS_POR_HORA.auto;
    expect(total).toBe(2.00);
  });
});
