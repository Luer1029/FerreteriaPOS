import { UnitCode, UnitOfMeasure } from '../types/unitOfMeasure';

export const UNITS_OF_MEASURE: Record<UnitCode, UnitOfMeasure> = {
  piece: { code: 'piece', name: 'Pieza', abbreviation: 'pza', allowsDecimals: false },
  meter: { code: 'meter', name: 'Metro', abbreviation: 'm', allowsDecimals: true },
  kilogram: { code: 'kilogram', name: 'Kilogramo', abbreviation: 'kg', allowsDecimals: true },
  gram: { code: 'gram', name: 'Gramo', abbreviation: 'g', allowsDecimals: true },
  liter: { code: 'liter', name: 'Litro', abbreviation: 'L', allowsDecimals: true },
  milliliter: { code: 'milliliter', name: 'Mililitro', abbreviation: 'ml', allowsDecimals: true },
  box: { code: 'box', name: 'Caja', abbreviation: 'caja', allowsDecimals: false },
  package: { code: 'package', name: 'Paquete', abbreviation: 'paq', allowsDecimals: false },
  roll: { code: 'roll', name: 'Rollo', abbreviation: 'rollo', allowsDecimals: false },
  pair: { code: 'pair', name: 'Par', abbreviation: 'par', allowsDecimals: false },
  set: { code: 'set', name: 'Juego', abbreviation: 'juego', allowsDecimals: false },
  other: { code: 'other', name: 'Otra', abbreviation: 'unidad', allowsDecimals: true },
};

export const UNITS_ARRAY = Object.values(UNITS_OF_MEASURE);

export function getUnit(code: UnitCode | string): UnitOfMeasure {
  return UNITS_OF_MEASURE[code as UnitCode] || UNITS_OF_MEASURE.piece;
}
