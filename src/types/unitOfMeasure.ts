export type UnitCode =
  | 'piece'
  | 'meter'
  | 'kilogram'
  | 'gram'
  | 'liter'
  | 'milliliter'
  | 'box'
  | 'package'
  | 'roll'
  | 'pair'
  | 'set'
  | 'other';

export interface UnitOfMeasure {
  code: UnitCode;
  name: string;
  abbreviation: string;
  allowsDecimals: boolean;
}
