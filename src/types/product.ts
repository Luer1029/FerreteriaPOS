import type { UnitCode } from './unitOfMeasure';

export type Product = {
  id: string;
  name: string;
  barcode: string;
  price: number;
  costPrice: number;
  stock: number;
  category: string;
  unitCode: UnitCode;
  minimumSaleQuantity: number;
  quantityStep: number;
};

export type CreateProductInput = Omit<Product, 'id'>;
export type UpdateProductInput = Partial<Omit<Product, 'id'>> & { id: string };
