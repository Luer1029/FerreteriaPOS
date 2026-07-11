import type { CreateSaleInput, PaymentMethod, Sale, SaleItem } from '../types/sale';
import { getDatabase, initializeDatabase } from './database';

type ProductRow = { id: string; name: string; barcode: string; price: number; stock: number };
type SaleRow = { id: string; folio: string; subtotal: number; total: number; payment_method: PaymentMethod; amount_received: number | null; change_amount: number | null; created_at: string };
type SaleItemRow = { id: string; sale_id: string; product_id: string; product_name: string; barcode: string; unit_price: number; quantity: number; subtotal: number };

function toSale(row: SaleRow): Sale {
  return { id: row.id, folio: row.folio, subtotal: Number(row.subtotal), total: Number(row.total), paymentMethod: row.payment_method, amountReceived: row.amount_received === null ? null : Number(row.amount_received), changeAmount: row.change_amount === null ? null : Number(row.change_amount), createdAt: row.created_at };
}
function toSaleItem(row: SaleItemRow): SaleItem {
  return { id: row.id, saleId: row.sale_id, productId: row.product_id, productName: row.product_name, barcode: row.barcode, unitPrice: Number(row.unit_price), quantity: Number(row.quantity), subtotal: Number(row.subtotal) };
}
function folioBase(date: Date) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `V-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export async function createSale(input: CreateSaleInput): Promise<Sale> {
  try {
    if (input.items.length === 0) throw new Error("El carrito está vacío.");
    if (!["cash", "card", "transfer"].includes(input.paymentMethod)) throw new Error("Selecciona un método de pago válido.");
    await initializeDatabase();
    const database = await getDatabase();
    let createdSale: Sale | null = null;

    await database.withExclusiveTransactionAsync(async (transaction) => {
      const nowDate = new Date();
      const createdAt = nowDate.toISOString();
      const base = folioBase(nowDate);
      let folio = base;
      let suffix = 0;
      while (await transaction.getFirstAsync<{ id: string }>("SELECT id FROM sales WHERE folio = ?", [folio])) {
        suffix += 1;
        folio = `${base}-${suffix.toString(36).toUpperCase()}`;
      }

      const timestamp = Date.now().toString();
      const saleId = `${timestamp}-${Math.random().toString(36).slice(2, 8)}`;
      const saleItems: SaleItem[] = [];
      let subtotal = 0;

      for (let index = 0; index < input.items.length; index += 1) {
        const requested = input.items[index];
        if (!Number.isInteger(requested.quantity) || requested.quantity <= 0) throw new Error("Todas las cantidades deben ser enteros mayores que 0.");
        const product = await transaction.getFirstAsync<ProductRow>("SELECT id, name, barcode, price, stock FROM products WHERE id = ?", [requested.productId]);
        if (!product) throw new Error("Uno de los productos ya no existe.");
        const stock = Number(product.stock);
        if (stock < requested.quantity) throw new Error(`${product.name} no tiene existencia suficiente. Disponible: ${stock}.`);
        const unitPrice = Number(product.price);
        const itemSubtotal = unitPrice * requested.quantity;
        subtotal += itemSubtotal;
        saleItems.push({ id: `${timestamp}-item-${index}-${Math.random().toString(36).slice(2, 6)}`, saleId, productId: product.id, productName: product.name, barcode: product.barcode, unitPrice, quantity: requested.quantity, subtotal: itemSubtotal });
      }

      const total = subtotal;
      let amountReceived: number | null = null;
      let changeAmount: number | null = null;
      if (input.paymentMethod === "cash") {
        if (input.amountReceived === undefined || !Number.isFinite(input.amountReceived)) throw new Error("Ingresa un monto recibido válido.");
        if (input.amountReceived < total) throw new Error(`El monto recibido es menor al total actualizado de $${total.toFixed(2)}.`);
        amountReceived = input.amountReceived;
        changeAmount = amountReceived - total;
      }

      createdSale = { id: saleId, folio, subtotal, total, paymentMethod: input.paymentMethod, amountReceived, changeAmount, createdAt };
      await transaction.runAsync("INSERT INTO sales (id, folio, subtotal, total, payment_method, amount_received, change_amount, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [saleId, folio, subtotal, total, input.paymentMethod, amountReceived, changeAmount, createdAt]);

      for (let index = 0; index < saleItems.length; index += 1) {
        const item = saleItems[index];
        const product = await transaction.getFirstAsync<ProductRow>("SELECT id, name, stock FROM products WHERE id = ?", [item.productId]);
        if (!product || Number(product.stock) < item.quantity) throw new Error(`${item.productName} ya no tiene existencia suficiente.`);
        const previousStock = Number(product.stock);
        const newStock = previousStock - item.quantity;
        await transaction.runAsync("INSERT INTO sale_items (id, sale_id, product_id, product_name, barcode, unit_price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [item.id, saleId, item.productId, item.productName, item.barcode, item.unitPrice, item.quantity, item.subtotal]);
        await transaction.runAsync("UPDATE products SET stock = ?, updated_at = ? WHERE id = ?", [newStock, createdAt, item.productId]);
        await transaction.runAsync("INSERT INTO inventory_movements (id, product_id, product_name, movement_type, quantity, previous_stock, new_stock, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [`${timestamp}-movement-${index}-${Math.random().toString(36).slice(2, 6)}`, item.productId, item.productName, "exit", item.quantity, previousStock, newStock, `Venta ${folio}`, createdAt]);
      }
    });

    if (!createdSale) throw new Error("No fue posible registrar la venta.");
    return createdSale;
  } catch (error) { throw error; }
}

export async function getAllSales(): Promise<Sale[]> {
  try { await initializeDatabase(); const database = await getDatabase(); return (await database.getAllAsync<SaleRow>("SELECT * FROM sales ORDER BY created_at DESC")).map(toSale); } catch (error) { throw error; }
}
export async function getSaleById(id: string): Promise<Sale | null> {
  try { await initializeDatabase(); const database = await getDatabase(); const row = await database.getFirstAsync<SaleRow>("SELECT * FROM sales WHERE id = ?", [id]); return row ? toSale(row) : null; } catch (error) { throw error; }
}
export async function getSaleItemsBySaleId(saleId: string): Promise<SaleItem[]> {
  try { await initializeDatabase(); const database = await getDatabase(); return (await database.getAllAsync<SaleItemRow>("SELECT * FROM sale_items WHERE sale_id = ?", [saleId])).map(toSaleItem); } catch (error) { throw error; }
}

export interface SalesSummary {
  totalSales: number;
  totalRevenue: number;
  totalItemsSold: number;
  cashSales: number;
  cardSales: number;
  transferSales: number;
}

export async function getSalesByDateRange(startDate: string, endDate: string): Promise<Sale[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<SaleRow>(
      'SELECT * FROM sales WHERE created_at >= ? AND created_at <= ? ORDER BY created_at DESC',
      [startDate, endDate],
    );
    return rows.map(toSale);
  } catch (error) { throw error; }
}

export async function getSalesSummaryByDateRange(startDate: string, endDate: string): Promise<SalesSummary> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const sales = await database.getFirstAsync<{ total_sales: number; total_revenue: number; cash_sales: number; card_sales: number; transfer_sales: number }>(
      'SELECT COUNT(*) AS total_sales, COALESCE(SUM(total), 0) AS total_revenue, SUM(CASE WHEN payment_method = ? THEN 1 ELSE 0 END) AS cash_sales, SUM(CASE WHEN payment_method = ? THEN 1 ELSE 0 END) AS card_sales, SUM(CASE WHEN payment_method = ? THEN 1 ELSE 0 END) AS transfer_sales FROM sales WHERE created_at >= ? AND created_at <= ?',
      ['cash', 'card', 'transfer', startDate, endDate],
    );
    const items = await database.getFirstAsync<{ total_items_sold: number }>(
      'SELECT COALESCE(SUM(si.quantity), 0) AS total_items_sold FROM sale_items si INNER JOIN sales s ON s.id = si.sale_id WHERE s.created_at >= ? AND s.created_at <= ?',
      [startDate, endDate],
    );
    return {
      totalSales: Number(sales?.total_sales ?? 0),
      totalRevenue: Number(sales?.total_revenue ?? 0),
      totalItemsSold: Number(items?.total_items_sold ?? 0),
      cashSales: Number(sales?.cash_sales ?? 0),
      cardSales: Number(sales?.card_sales ?? 0),
      transferSales: Number(sales?.transfer_sales ?? 0),
    };
  } catch (error) { throw error; }
}
