export type CashSessionStatus = 'open' | 'closed';

export type CashMovementType = 'income' | 'expense';

export interface CashSession {
  id: string;
  folio: string;
  status: CashSessionStatus;
  openingAmount: number;
  expectedCash: number;
  countedCash: number | null;
  difference: number | null;
  totalCashSales: number;
  totalCardSales: number;
  totalTransferSales: number;
  totalOtherIncome: number;
  totalExpenses: number;
  notes: string;
  openedAt: string;
  closedAt: string | null;
  userId?: string | null;
  userName?: string | null;
}

export interface CashMovement {
  id: string;
  cashSessionId: string;
  movementType: CashMovementType;
  amount: number;
  reason: string;
  createdAt: string;
  userId?: string | null;
  userName?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
}

export interface CashSessionSummary {
  cashSalesCount: number;
  cashSalesTotal: number;
  cardSalesCount: number;
  cardSalesTotal: number;
  transferSalesCount: number;
  transferSalesTotal: number;
  otherIncome: number;
  expenses: number;
  expectedCash: number;
}
