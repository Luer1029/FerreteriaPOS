import { getDatabase, initializeDatabase } from './database';
import type { ProfitSummary, TopSellingProduct, LowMovementProduct } from '../types/businessReport';

export async function getProfitSummaryByDateRange(startDate: string, endDate: string): Promise<ProfitSummary> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    const salesRow = await database.getFirstAsync<{
      salesCount: number;
      revenue: number;
    }>(
      `SELECT 
        COUNT(id) as salesCount,
        COALESCE(SUM(total), 0) as revenue
       FROM sales
       WHERE created_at >= ? AND created_at <= ?`,
      [startDate, endDate]
    );

    const itemsRow = await database.getFirstAsync<{
      costOfGoodsSold: number;
      unitsSold: number;
    }>(
      `SELECT 
        COALESCE(SUM(si.total_cost), 0) as costOfGoodsSold,
        COALESCE(SUM(si.quantity), 0) as unitsSold
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       WHERE s.created_at >= ? AND s.created_at <= ?`,
      [startDate, endDate]
    );

    const returnRow = await database.getFirstAsync<{
      totalRefunds: number;
    }>(
      `SELECT 
        COALESCE(SUM(total_refund), 0) as totalRefunds
       FROM sale_returns
       WHERE created_at >= ? AND created_at <= ?`,
      [startDate, endDate]
    );

    const returnItemsRow = await database.getFirstAsync<{
      refundedUnits: number;
      refundedCost: number;
    }>(
      `SELECT 
        COALESCE(SUM(ri.quantity), 0) as refundedUnits,
        COALESCE(SUM(ri.quantity * ri.unit_cost), 0) as refundedCost
       FROM sale_return_items ri
       INNER JOIN sale_returns sr ON sr.id = ri.return_id
       WHERE sr.created_at >= ? AND sr.created_at <= ?`,
      [startDate, endDate]
    );

    const salesCount = salesRow?.salesCount ?? 0;
    const grossRevenue = salesRow?.revenue ?? 0;
    const grossCostOfGoodsSold = itemsRow?.costOfGoodsSold ?? 0;
    const grossUnitsSold = itemsRow?.unitsSold ?? 0;
    
    const totalRefunds = returnRow?.totalRefunds ?? 0;
    const returnedUnits = returnItemsRow?.refundedUnits ?? 0;
    const refundedCostOfGoodsSold = returnItemsRow?.refundedCost ?? 0;

    const netRevenue = grossRevenue - totalRefunds;
    const netUnitsSold = grossUnitsSold - returnedUnits;
    const netCostOfGoodsSold = grossCostOfGoodsSold - refundedCostOfGoodsSold;
    
    const netGrossProfit = netRevenue - netCostOfGoodsSold;
    const profitMargin = netRevenue > 0 ? (netGrossProfit / netRevenue) * 100 : 0;
    const averageTicket = salesCount > 0 ? grossRevenue / salesCount : 0;

    return {
      salesCount,
      grossRevenue,
      totalRefunds,
      netRevenue,
      grossCostOfGoodsSold,
      refundedCostOfGoodsSold,
      netCostOfGoodsSold,
      netGrossProfit,
      profitMargin,
      grossUnitsSold,
      returnedUnits,
      netUnitsSold,
      averageTicket,
    };
  } catch (error) {
    throw error;
  }
}

export async function getTopSellingProductsByDateRange(startDate: string, endDate: string): Promise<TopSellingProduct[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<TopSellingProduct>(
      `SELECT 
         si.product_id as productId,
         si.product_name as productName,
         si.barcode as barcode,
         SUM(si.quantity) as unitsSold,
         SUM(si.subtotal) as revenue,
         SUM(si.total_cost) as cost,
         SUM(si.profit) as profit,
         p.unit_code as unitCode
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       LEFT JOIN products p ON p.id = si.product_id
       WHERE s.created_at >= ? AND s.created_at <= ?
       GROUP BY si.product_id, si.product_name, si.barcode, p.unit_code
       ORDER BY unitsSold DESC
       LIMIT 10`,
      [startDate, endDate]
    );
    return rows;
  } catch (error) {
    throw error;
  }
}

export async function getLeastSellingProductsByDateRange(startDate: string, endDate: string): Promise<LowMovementProduct[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    // We get all products and left join with sale_items inside the date range.
    const rows = await database.getAllAsync<LowMovementProduct>(
      `SELECT 
         p.id as productId,
         p.name as productName,
         p.barcode as barcode,
         p.stock as stock,
         COALESCE(SUM(si.quantity), 0) as unitsSold,
         MAX(s.created_at) as lastSaleAt,
         p.unit_code as unitCode
       FROM products p
       LEFT JOIN sale_items si ON p.id = si.product_id
       LEFT JOIN sales s ON si.sale_id = s.id AND s.created_at >= ? AND s.created_at <= ?
       GROUP BY p.id, p.name, p.barcode, p.stock, p.unit_code
       ORDER BY unitsSold ASC, p.stock DESC
       LIMIT 10`,
      [startDate, endDate]
    );
    return rows;
  } catch (error) {
    throw error;
  }
}

export async function getInventoryValuation() {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    const row = await database.getFirstAsync<{
      totalProducts: number;
      totalUnits: number;
      valuationAtCost: number;
      valuationAtSalePrice: number;
    }>(
      `SELECT 
         COUNT(id) as totalProducts,
         COALESCE(SUM(stock), 0) as totalUnits,
         COALESCE(SUM(stock * cost_price), 0) as valuationAtCost,
         COALESCE(SUM(stock * price), 0) as valuationAtSalePrice
       FROM products
       WHERE stock > 0`
    );

    const totalProducts = row?.totalProducts ?? 0;
    const totalUnits = row?.totalUnits ?? 0;
    const valuationAtCost = row?.valuationAtCost ?? 0;
    const valuationAtSalePrice = row?.valuationAtSalePrice ?? 0;
    const potentialGrossProfit = valuationAtSalePrice - valuationAtCost;

    return {
      totalProducts,
      totalUnits,
      valuationAtCost,
      valuationAtSalePrice,
      potentialGrossProfit,
    };
  } catch (error) {
    throw error;
  }
}

export async function getSalesByPaymentMethodSummary(startDate: string, endDate: string) {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    const row = await database.getFirstAsync<{
      cashCount: number;
      cashTotal: number;
      cardCount: number;
      cardTotal: number;
      transferCount: number;
      transferTotal: number;
    }>(
      `SELECT 
         SUM(CASE WHEN payment_method = 'cash' THEN 1 ELSE 0 END) as cashCount,
         COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0) as cashTotal,
         SUM(CASE WHEN payment_method = 'card' THEN 1 ELSE 0 END) as cardCount,
         COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0) as cardTotal,
         SUM(CASE WHEN payment_method = 'transfer' THEN 1 ELSE 0 END) as transferCount,
         COALESCE(SUM(CASE WHEN payment_method = 'transfer' THEN total ELSE 0 END), 0) as transferTotal
       FROM sales
       WHERE created_at >= ? AND created_at <= ?`,
      [startDate, endDate]
    );

    return {
      cashCount: row?.cashCount ?? 0,
      cashTotal: row?.cashTotal ?? 0,
      cardCount: row?.cardCount ?? 0,
      cardTotal: row?.cardTotal ?? 0,
      transferCount: row?.transferCount ?? 0,
      transferTotal: row?.transferTotal ?? 0,
    };
  } catch (error) {
    throw error;
  }
}

export async function countSalesItemsWithoutHistoricalCost(startDate: string, endDate: string): Promise<number> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    const row = await database.getFirstAsync<{ missingCount: number }>(
      `SELECT COUNT(*) as missingCount
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       WHERE s.created_at >= ? AND s.created_at <= ? AND si.unit_cost = 0`,
      [startDate, endDate]
    );

    return row?.missingCount ?? 0;
  } catch (error) {
    throw error;
  }
}
