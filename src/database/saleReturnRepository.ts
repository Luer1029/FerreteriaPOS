import { getDatabase } from './database';
import type { CreateSaleReturnInput, SaleReturn, SaleReturnItem } from '../types/saleReturn';
import { getCashSessionSummary } from './cashRegisterRepository';
import type { Sale, SaleItem } from '../types/sale';
import { getSaleById } from './salesRepository';
import { getUnit } from '../constants/unitsOfMeasure';

export interface ReturnableItem extends SaleItem {
  returnedQuantity: number;
  availableQuantity: number;
  maxSubtotalRefundable: number;
}

export async function getReturnableItemsForSale(saleId: string): Promise<ReturnableItem[]> {
  const db = await getDatabase();
  const sale = await getSaleById(saleId);
  
  if (!sale) {
    throw new Error('Venta no encontrada.');
  }

  const items = await db.getAllAsync<any>(
    'SELECT * FROM sale_items WHERE sale_id = ?',
    [saleId]
  );

  const returnableItems: ReturnableItem[] = [];

  for (const item of items) {
    const returned = await getReturnedQuantityBySaleItemId(item.id);
    const available = item.quantity - returned;
    
    returnableItems.push({
      id: item.id,
      saleId: item.sale_id,
      productId: item.product_id,
      productName: item.product_name,
      barcode: item.barcode,
      unitPrice: item.unit_price,
      unitCost: item.unit_cost,
      quantity: item.quantity,
      subtotal: item.subtotal,
      totalCost: item.total_cost,
      profit: item.profit,
      returnedQuantity: returned,
      availableQuantity: available,
      maxSubtotalRefundable: available * item.unit_price
    });
  }

  return returnableItems;
}

export async function getReturnedQuantityBySaleItemId(saleItemId: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total_returned: number | null }>(
    'SELECT SUM(quantity) as total_returned FROM sale_return_items WHERE sale_item_id = ?',
    [saleItemId]
  );
  return result?.total_returned ?? 0;
}

export async function createSaleReturn(input: CreateSaleReturnInput, userName: string): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    const sale = await getSaleById(input.saleId);
    if (!sale) throw new Error('Venta no encontrada.');

    if (input.items.length === 0) {
      throw new Error('Debes seleccionar al menos un artículo para devolver.');
    }
    
    if (!input.reason.trim()) {
      throw new Error('El motivo es obligatorio.');
    }

    if (!['cash', 'card', 'transfer'].includes(input.refundMethod)) {
      throw new Error('Método de reembolso inválido.');
    }

    if (sale.paymentMethod === 'cash' && input.refundMethod !== 'cash') {
      throw new Error('Una venta en efectivo solo puede reembolsarse en efectivo.');
    }

    let cashSessionId: string | null = null;
    let expectedCash = 0;

    const openSession = await db.getFirstAsync<any>('SELECT id FROM cash_sessions WHERE status = "open"');
    
    if (openSession && openSession.id) {
      cashSessionId = openSession.id;
      const summary = await getCashSessionSummary(openSession.id);
      expectedCash = summary.expectedCash;
    }

    if (input.refundMethod === 'cash') {
      if (!cashSessionId) {
        throw new Error('Debe existir una caja abierta para reembolsar en efectivo.');
      }
    }

    const returnItemsToInsert = [];
    let totalRefund = 0;

    for (const inputItem of input.items) {
      if (inputItem.quantity <= 0) {
        throw new Error('La cantidad a devolver debe ser mayor que 0.');
      }

      const saleItem = await db.getFirstAsync<any>(
        'SELECT * FROM sale_items WHERE id = ? AND sale_id = ?',
        [inputItem.saleItemId, input.saleId]
      );

      if (!saleItem) {
        throw new Error(`Artículo ${inputItem.saleItemId} no encontrado en la venta.`);
      }

      const product = await db.getFirstAsync<any>('SELECT unit_code FROM products WHERE id = ?', [saleItem.product_id]);
      const unit = product ? getUnit(product.unit_code) : getUnit('piece');

      if (!unit.allowsDecimals && !Number.isInteger(inputItem.quantity)) {
        throw new Error(`El producto ${saleItem.product_name} solo permite devolver cantidades enteras.`);
      }

      const returnedSoFar = await getReturnedQuantityBySaleItemId(saleItem.id);
      const availableToReturn = saleItem.quantity - returnedSoFar;

      if (availableToReturn <= 0) {
        throw new Error(`El artículo ${saleItem.product_name} ya ha sido devuelto por completo.`);
      }

      if (inputItem.quantity > availableToReturn) {
        throw new Error(`No puedes devolver más unidades de ${saleItem.product_name} que las disponibles (${availableToReturn}).`);
      }

      const subtotalRefund = saleItem.unit_price * inputItem.quantity;
      totalRefund += subtotalRefund;

      returnItemsToInsert.push({
        saleItem,
        quantity: inputItem.quantity,
        subtotalRefund
      });
    }

    if (input.refundMethod === 'cash' && totalRefund > expectedCash) {
      throw new Error('No hay suficiente efectivo disponible en caja para realizar el reembolso.');
    }

    // Generate folio
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    
    let folio = `DEV-${yyyy}${mm}${dd}-${hh}${min}${ss}`;
    const existingFolio = await db.getFirstAsync<{ id: string }>('SELECT id FROM sale_returns WHERE folio = ?', [folio]);
    if (existingFolio) {
      folio += `-${Math.floor(Math.random() * 1000)}`;
    }

    const returnId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = now.toISOString();

    // Insert sale_returns
    await db.runAsync(
      `INSERT INTO sale_returns (
        id, folio, sale_id, sale_folio, total_refund, refund_method, reason, user_id, user_name, cash_session_id, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [returnId, folio, input.saleId, sale.folio, totalRefund, input.refundMethod, input.reason.trim(), input.userId, userName, cashSessionId, 'completed', createdAt]
    );

    for (const item of returnItemsToInsert) {
      const saleItem = item.saleItem;

      // Update product stock
      const product = await db.getFirstAsync<any>('SELECT stock FROM products WHERE id = ?', [saleItem.product_id]);
      if (!product) {
        throw new Error(`El producto ${saleItem.product_name} ya no existe y no puede reincorporarse al inventario.`);
      }

      const previousStock = product.stock;
      const newStock = previousStock + item.quantity;

      await db.runAsync('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?', [newStock, createdAt, saleItem.product_id]);

      // Insert sale_return_items
      const returnItemId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await db.runAsync(
        `INSERT INTO sale_return_items (
          id, return_id, sale_item_id, product_id, product_name, barcode, unit_price, unit_cost, quantity, subtotal, previous_stock, new_stock
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [returnItemId, returnId, saleItem.id, saleItem.product_id, saleItem.product_name, saleItem.barcode, saleItem.unit_price, saleItem.unit_cost, item.quantity, item.subtotalRefund, previousStock, newStock]
      );

      // Insert inventory movement
      const invMovId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await db.runAsync(
        `INSERT INTO inventory_movements (
          id, product_id, product_name, movement_type, quantity, previous_stock, new_stock, reason, created_at, user_id, user_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [invMovId, saleItem.product_id, saleItem.product_name, 'entry', item.quantity, previousStock, newStock, `Devolución ${folio}`, createdAt, input.userId, userName]
      );
    }

    // Insert cash movement if cash
    if (input.refundMethod === 'cash' && cashSessionId) {
      const cashMovId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await db.runAsync(
        `INSERT INTO cash_movements (
          id, cash_session_id, movement_type, amount, reason, created_at, user_id, user_name, reference_type, reference_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [cashMovId, cashSessionId, 'expense', totalRefund, `Devolución ${folio}`, createdAt, input.userId, userName, 'sale_return', returnId]
      );

      // Update cash_sessions total_expenses
      await db.runAsync(
        'UPDATE cash_sessions SET total_expenses = total_expenses + ? WHERE id = ?',
        [totalRefund, cashSessionId]
      );
    }
  });
}

export async function getAllSaleReturns(): Promise<SaleReturn[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>('SELECT * FROM sale_returns ORDER BY created_at DESC');
  
  return rows.map(mapSaleReturn);
}

export async function getSaleReturnById(id: string): Promise<SaleReturn | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<any>('SELECT * FROM sale_returns WHERE id = ?', [id]);
  return row ? mapSaleReturn(row) : null;
}

export async function getReturnsBySaleId(saleId: string): Promise<SaleReturn[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>('SELECT * FROM sale_returns WHERE sale_id = ? ORDER BY created_at DESC', [saleId]);
  return rows.map(mapSaleReturn);
}

export async function getSaleReturnItemsByReturnId(returnId: string): Promise<SaleReturnItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>('SELECT * FROM sale_return_items WHERE return_id = ?', [returnId]);
  
  return rows.map(row => ({
    id: row.id,
    returnId: row.return_id,
    saleItemId: row.sale_item_id,
    productId: row.product_id,
    productName: row.product_name,
    barcode: row.barcode,
    unitPrice: row.unit_price,
    unitCost: row.unit_cost,
    quantity: row.quantity,
    subtotal: row.subtotal,
    previousStock: row.previous_stock,
    newStock: row.new_stock
  }));
}

export async function getSaleReturnSummaryByDateRange(startDate: string, endDate: string) {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total_refunds: number | null, count: number }>(
    'SELECT SUM(total_refund) as total_refunds, COUNT(*) as count FROM sale_returns WHERE date(created_at) >= date(?) AND date(created_at) <= date(?)',
    [startDate, endDate]
  );
  
  const items = await db.getFirstAsync<{ total_units: number | null, total_cost: number | null }>(
    `SELECT SUM(r.quantity) as total_units, SUM(r.quantity * r.unit_cost) as total_cost 
     FROM sale_return_items r 
     INNER JOIN sale_returns sr ON sr.id = r.return_id 
     WHERE date(sr.created_at) >= date(?) AND date(sr.created_at) <= date(?)`,
    [startDate, endDate]
  );

  return {
    totalRefunds: result?.total_refunds ?? 0,
    returnCount: result?.count ?? 0,
    totalUnitsReturned: items?.total_units ?? 0,
    totalCostReturned: items?.total_cost ?? 0
  };
}

function mapSaleReturn(row: any): SaleReturn {
  return {
    id: row.id,
    folio: row.folio,
    saleId: row.sale_id,
    saleFolio: row.sale_folio,
    totalRefund: row.total_refund,
    refundMethod: row.refund_method,
    reason: row.reason,
    userId: row.user_id,
    userName: row.user_name,
    cashSessionId: row.cash_session_id,
    status: row.status,
    createdAt: row.created_at
  };
}
