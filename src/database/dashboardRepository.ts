import { getDatabase, initializeDatabase } from './database';

export interface DashboardSummary {
  totalProducts: number;
  totalUnits: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  todaySalesCount: number;
  todayRevenue: number;
  monthSalesCount: number;
  monthRevenue: number;
}

type InventorySummaryRow = {
  total_products: number;
  total_units: number;
  low_stock_products: number;
  out_of_stock_products: number;
};

type SalesSummaryRow = {
  sales_count: number;
  revenue: number;
};

function getTodayRange(): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString() };
}

function getMonthRange(): { start: string; end: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start: start.toISOString(), end: now.toISOString() };
}

export async function getDashboardSummary(lowStockLimit: number): Promise<DashboardSummary> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const inventory = await database.getFirstAsync<InventorySummaryRow>(
      `SELECT
        COUNT(*) AS total_products,
        COALESCE(SUM(stock), 0) AS total_units,
        COALESCE(SUM(CASE WHEN stock > 0 AND stock <= ? THEN 1 ELSE 0 END), 0) AS low_stock_products,
        COALESCE(SUM(CASE WHEN stock = 0 THEN 1 ELSE 0 END), 0) AS out_of_stock_products
      FROM products`,
      [lowStockLimit],
    );

    const today = getTodayRange();
    const todaySales = await database.getFirstAsync<SalesSummaryRow>(
      `SELECT
        COUNT(*) AS sales_count,
        COALESCE(SUM(total), 0) AS revenue
      FROM sales
      WHERE created_at >= ? AND created_at <= ?`,
      [today.start, today.end],
    );

    const month = getMonthRange();
    const monthSales = await database.getFirstAsync<SalesSummaryRow>(
      `SELECT
        COUNT(*) AS sales_count,
        COALESCE(SUM(total), 0) AS revenue
      FROM sales
      WHERE created_at >= ? AND created_at <= ?`,
      [month.start, month.end],
    );

    return {
      totalProducts: Number(inventory?.total_products ?? 0),
      totalUnits: Number(inventory?.total_units ?? 0),
      lowStockProducts: Number(inventory?.low_stock_products ?? 0),
      outOfStockProducts: Number(inventory?.out_of_stock_products ?? 0),
      todaySalesCount: Number(todaySales?.sales_count ?? 0),
      todayRevenue: Number(todaySales?.revenue ?? 0),
      monthSalesCount: Number(monthSales?.sales_count ?? 0),
      monthRevenue: Number(monthSales?.revenue ?? 0),
    };
  } catch (error) {
    throw error;
  }
}
