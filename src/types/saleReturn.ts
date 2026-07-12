export type SaleReturnStatus = 'completed';

export type RefundMethod = 'cash' | 'card' | 'transfer';

export interface SaleReturn {
  id: string;
  folio: string;
  saleId: string;
  saleFolio: string;
  totalRefund: number;
  refundMethod: RefundMethod;
  reason: string;
  userId: string;
  userName: string;
  cashSessionId: string | null;
  status: SaleReturnStatus;
  createdAt: string;
}

export interface SaleReturnItem {
  id: string;
  returnId: string;
  saleItemId: string;
  productId: string;
  productName: string;
  barcode: string;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  subtotal: number;
  previousStock: number;
  newStock: number;
}

export interface CreateSaleReturnInput {
  saleId: string;
  items: {
    saleItemId: string;
    quantity: number;
  }[];
  refundMethod: RefundMethod;
  reason: string;
  userId: string;
}
