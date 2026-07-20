import { getUnit } from '../constants/unitsOfMeasure';
import type { UnitCode } from '../types/unitOfMeasure';

export function roundQuantity(value: number): number {
  return Number(Math.round(Number(value + 'e' + 3)) + 'e-' + 3);
}

export function normalizeQuantity(value: string | number): number {
  if (typeof value === 'number') {
    return roundQuantity(value);
  }
  const parsed = Number(value.replace(',', '.'));
  return isNaN(parsed) ? 0 : roundQuantity(parsed);
}

export function formatQuantity(value: number, unitCode?: UnitCode | string, showUnit = true): string {
  const rounded = roundQuantity(value);
  // Avoid unnecessary decimals (e.g. 5.000 -> 5)
  // Max 3 decimals are kept because of roundQuantity.
  const stringValue = rounded.toString();
  
  if (!unitCode || !showUnit) {
    return stringValue;
  }
  
  const unit = getUnit(unitCode);
  return `${stringValue} ${unit.abbreviation}`;
}

export function isValidQuantityForProduct(
  value: number,
  product: { unitCode: UnitCode | string; minimumSaleQuantity: number; quantityStep: number }
): boolean {
  const unit = getUnit(product.unitCode);
  const qty = roundQuantity(value);
  
  if (qty <= 0) return false;
  
  if (!unit.allowsDecimals) {
    if (!Number.isInteger(qty)) return false;
  }
  
  if (qty < product.minimumSaleQuantity) {
    return false;
  }
  
  // Check if it's a multiple of quantityStep
  // (qty - minSale) % step == 0 doesn't always apply if they just want multiples of step.
  // Actually, standard is that quantity must be a multiple of quantityStep.
  // We use roundQuantity to avoid precision errors in modulo:
  const remainder = roundQuantity(qty % product.quantityStep);
  // remainder should be 0 or very close to quantityStep
  if (remainder !== 0 && remainder !== product.quantityStep) {
    return false;
  }
  
  return true;
}

export function getQuantityDecimals(value: number): number {
  const str = value.toString();
  if (str.includes('.')) {
    return str.split('.')[1].length;
  }
  return 0;
}
