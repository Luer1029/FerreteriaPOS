export type PaymentMethod = 'cash' | 'card' | 'transfer';
import type { CreditSaleStatus } from './customerCredit';

export interface Sale {
  id: string;
  folio: string;
  subtotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountReceived: number | null;
  changeAmount: number | null;
  createdAt: string;
  cashSessionId: string | null;
  userId: string | null;
  userName: string | null;
  customerId: string | null;
  customerName: string | null;
  saleType: 'cash' | 'credit';
  creditStatus: CreditSaleStatus | null;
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
  unitCost: number;
  totalCost: number;
  profit: number;
  unitCode?: any;
}

export interface CreateSaleInput {
  items: { productId: string; quantity: number }[];
  paymentMethod: PaymentMethod;
  amountReceived?: number;
  userId?: string | null;
  userName?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  saleType?: 'cash' | 'credit';
  dueDate?: string | null;
  creditNotes?: string;
}
