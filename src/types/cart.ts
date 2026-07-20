import type { UnitCode } from './unitOfMeasure';

export interface CartItem {
  productId: string;
  name: string;
  barcode: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
  unitCode: UnitCode | string;
  minimumSaleQuantity: number;
  quantityStep: number;
}
