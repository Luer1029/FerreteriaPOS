export type PaymentMethod = 'cash' | 'card' | 'transfer';

export interface Sale {
  id: string;
  folio: string;
  subtotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountReceived: number | null;
  changeAmount: number | null;
  createdAt: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string;
  productName: string;
  barcode: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface CreateSaleInput {
  items: { productId: string; quantity: number }[];
  paymentMethod: PaymentMethod;
  amountReceived?: number;
}
