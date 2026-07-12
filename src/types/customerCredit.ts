export type CreditSaleStatus = 'pending' | 'partial' | 'paid';

export type CustomerPaymentMethod = 'cash' | 'card' | 'transfer';

export interface CreditSale {
  id: string;
  saleId: string;
  saleFolio: string;
  customerId: string;
  customerName: string;
  originalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  status: CreditSaleStatus;
  dueDate: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPayment {
  id: string;
  folio: string;
  customerId: string;
  customerName: string;
  creditSaleId: string | null;
  amount: number;
  paymentMethod: CustomerPaymentMethod;
  cashSessionId: string | null;
  userId: string;
  userName: string;
  notes: string;
  createdAt: string;
}

export interface CreateCustomerPaymentInput {
  customerId: string;
  creditSaleId?: string | null;
  amount: number;
  paymentMethod: CustomerPaymentMethod;
  userId: string;
  notes?: string;
}
