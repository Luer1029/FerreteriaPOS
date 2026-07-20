export interface ProfitSummary {
  salesCount: number;
  grossRevenue: number;
  totalRefunds: number;
  netRevenue: number;
  grossCostOfGoodsSold: number;
  refundedCostOfGoodsSold: number;
  netCostOfGoodsSold: number;
  netGrossProfit: number;
  profitMargin: number;
  grossUnitsSold: number;
  returnedUnits: number;
  netUnitsSold: number;
  averageTicket: number;
}

export interface TopSellingProduct {
  productId: string;
  productName: string;
  barcode: string;
  unitsSold: number;
  revenue: number;
  cost: number;
  profit: number;
  unitCode?: any;
}

export interface LowMovementProduct {
  productId: string;
  productName: string;
  barcode: string;
  stock: number;
  unitsSold: number;
  lastSaleAt: string | null;
  unitCode?: any;
}
