import type { SQLiteDatabase } from 'expo-sqlite';

import type { CreatePurchaseInput, Purchase, PurchaseItem, PurchasePaymentStatus } from '../types/purchase';
import { getDatabase, initializeDatabase } from './database';
import { isValidQuantityForProduct } from '../utils/quantity';

type PurchaseRow = {
  id: string;
  folio: string;
  supplier_id: string;
  supplier_name: string;
  subtotal: number;
  total: number;
  payment_status: string;
  notes: string;
  created_at: string;
  user_id: string | null;
  user_name: string | null;
};

type PurchaseItemRow = {
  id: string;
  purchase_id: string;
  product_id: string;
  product_name: string;
  barcode: string;
  unit_cost: number;
  quantity: number;
  subtotal: number;
  previous_stock: number;
  new_stock: number;
};

type SupplierRow = { id: string; business_name: string };
type ProductRow = { id: string; name: string; barcode: string; stock: number; cost_price: number };

function toPurchase(row: PurchaseRow): Purchase {
  return {
    id: row.id,
    folio: row.folio,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    subtotal: Number(row.subtotal),
    total: Number(row.total),
    paymentStatus: row.payment_status as PurchasePaymentStatus,
    notes: row.notes,
    createdAt: row.created_at,
    userId: row.user_id,
    userName: row.user_name,
  };
}

function toPurchaseItem(row: PurchaseItemRow): PurchaseItem {
  return {
    id: row.id,
    purchaseId: row.purchase_id,
    productId: row.product_id,
    productName: row.product_name,
    barcode: row.barcode,
    unitCost: Number(row.unit_cost),
    quantity: Number(row.quantity),
    subtotal: Number(row.subtotal),
    previousStock: Number(row.previous_stock),
    newStock: Number(row.new_stock),
  };
}

function generateFolio(date: Date, suffix?: string): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const HH = String(date.getHours()).padStart(2, '0');
  const MM = String(date.getMinutes()).padStart(2, '0');
  const SS = String(date.getSeconds()).padStart(2, '0');
  let folio = `C-${yyyy}${mm}${dd}-${HH}${MM}${SS}`;
  if (suffix) {
    folio += `-${suffix}`;
  }
  return folio;
}

export async function createPurchase(input: CreatePurchaseInput): Promise<Purchase> {
  try {
    if (!input.supplierId) throw new Error('El proveedor es obligatorio.');
    if (!input.items || input.items.length === 0) throw new Error('La compra debe tener al menos un producto.');

    await initializeDatabase();
    const database = await getDatabase();
    
    let createdPurchase: Purchase | null = null;
    
    await database.withExclusiveTransactionAsync(async (transaction) => {
      // Validate supplier
      const supplier = await transaction.getFirstAsync<SupplierRow>(
        'SELECT id, business_name FROM suppliers WHERE id = ?',
        [input.supplierId]
      );
      if (!supplier) throw new Error('El proveedor no existe.');

      const now = new Date();
      let folio = generateFolio(now);
      const existingPurchase = await transaction.getFirstAsync('SELECT id FROM purchases WHERE folio = ?', [folio]);
      if (existingPurchase) {
        folio = generateFolio(now, Math.random().toString(36).substring(2, 6).toUpperCase());
      }

      const purchaseId = `pur-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      let purchaseSubtotal = 0;

      const itemsToInsert: PurchaseItemRow[] = [];
      const inventoryMovementsToInsert: any[] = [];
      const productsToUpdate: any[] = [];

      for (const item of input.items) {
        if (item.unitCost < 0) {
          throw new Error('El costo unitario no puede ser negativo.');
        }

        const product = await transaction.getFirstAsync<any>(
          'SELECT id, name, barcode, stock, cost_price, unit_code, minimum_sale_quantity, quantity_step FROM products WHERE id = ?',
          [item.productId]
        );
        if (!product) throw new Error(`El producto con ID ${item.productId} no existe.`);

        const validProductConfig = { unitCode: product.unit_code, minimumSaleQuantity: product.minimum_sale_quantity, quantityStep: product.quantity_step };
        if (!isValidQuantityForProduct(item.quantity, validProductConfig)) {
          throw new Error(`La cantidad ${item.quantity} no es válida para ${product.name}.`);
        }

        const itemSubtotal = item.quantity * item.unitCost;
        purchaseSubtotal += itemSubtotal;

        const previousStock = Number(product.stock);
        const newStock = previousStock + item.quantity;

        const itemId = `pitem-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        
        itemsToInsert.push({
          id: itemId,
          purchase_id: purchaseId,
          product_id: product.id,
          product_name: product.name,
          barcode: product.barcode,
          unit_cost: item.unitCost,
          quantity: item.quantity,
          subtotal: itemSubtotal,
          previous_stock: previousStock,
          new_stock: newStock,
        });

        inventoryMovementsToInsert.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
          product_id: product.id,
          product_name: product.name,
          movement_type: 'entry',
          quantity: item.quantity,
          previous_stock: previousStock,
          new_stock: newStock,
          reason: `Compra ${folio}`,
          created_at: now.toISOString(),
          user_id: input.userId || null,
          user_name: input.userName || null,
        });

        productsToUpdate.push({
          id: product.id,
          newStock: newStock,
          newCost: item.unitCost,
          updatedAt: now.toISOString(),
        });
      }

      const purchaseTotal = purchaseSubtotal; // For now, total = subtotal

      // Insert Purchase
      await transaction.runAsync(
        'INSERT INTO purchases (id, folio, supplier_id, supplier_name, subtotal, total, payment_status, notes, created_at, user_id, user_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          purchaseId,
          folio,
          supplier.id,
          supplier.business_name,
          purchaseSubtotal,
          purchaseTotal,
          input.paymentStatus,
          input.notes || '',
          now.toISOString(),
          input.userId || null,
          input.userName || null
        ]
      );

      // Insert Items
      for (const item of itemsToInsert) {
        await transaction.runAsync(
          'INSERT INTO purchase_items (id, purchase_id, product_id, product_name, barcode, unit_cost, quantity, subtotal, previous_stock, new_stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [item.id, item.purchase_id, item.product_id, item.product_name, item.barcode, item.unit_cost, item.quantity, item.subtotal, item.previous_stock, item.new_stock]
        );
      }

      // Update Products
      for (const prod of productsToUpdate) {
        await transaction.runAsync(
          'UPDATE products SET stock = ?, cost_price = ?, updated_at = ? WHERE id = ?',
          [prod.newStock, prod.newCost, prod.updatedAt, prod.id]
        );
      }

      // Insert Inventory Movements
      for (const mov of inventoryMovementsToInsert) {
        await transaction.runAsync(
          'INSERT INTO inventory_movements (id, product_id, product_name, movement_type, quantity, previous_stock, new_stock, reason, created_at, user_id, user_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [mov.id, mov.product_id, mov.product_name, mov.movement_type, mov.quantity, mov.previous_stock, mov.new_stock, mov.reason, mov.created_at, mov.user_id, mov.user_name]
        );
      }

      createdPurchase = {
        id: purchaseId,
        folio: folio,
        supplierId: supplier.id,
        supplierName: supplier.business_name,
        subtotal: purchaseSubtotal,
        total: purchaseTotal,
        paymentStatus: input.paymentStatus,
        notes: input.notes || '',
        createdAt: now.toISOString(),
        userId: input.userId || null,
        userName: input.userName || null,
      };
    });
    
    if (!createdPurchase) throw new Error("No se pudo crear la compra.");
    return createdPurchase;
  } catch (error) {
    throw error;
  }
}

export async function getAllPurchases(): Promise<Purchase[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<PurchaseRow>(
      'SELECT * FROM purchases ORDER BY created_at DESC'
    );
    return rows.map(toPurchase);
  } catch (error) {
    throw error;
  }
}

export async function getPurchasesBySupplier(supplierId: string): Promise<Purchase[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<PurchaseRow>(
      'SELECT * FROM purchases WHERE supplier_id = ? ORDER BY created_at DESC',
      [supplierId]
    );
    return rows.map(toPurchase);
  } catch (error) {
    throw error;
  }
}

export async function getPurchaseById(id: string): Promise<Purchase | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<PurchaseRow>(
      'SELECT * FROM purchases WHERE id = ?',
      [id]
    );
    return row ? toPurchase(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function getPurchaseItemsByPurchaseId(purchaseId: string): Promise<PurchaseItem[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<PurchaseItemRow>(
      'SELECT * FROM purchase_items WHERE purchase_id = ?',
      [purchaseId]
    );
    return rows.map(toPurchaseItem);
  } catch (error) {
    throw error;
  }
}

export async function getPurchasesByDateRange(startDate: string, endDate: string): Promise<Purchase[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<PurchaseRow>(
      'SELECT * FROM purchases WHERE created_at >= ? AND created_at <= ? ORDER BY created_at DESC',
      [startDate, endDate]
    );
    return rows.map(toPurchase);
  } catch (error) {
    throw error;
  }
}

type PurchaseSummaryRow = {
  totalPurchases: number;
  totalSpent: number;
  totalUnitsPurchased: number;
  paidPurchases: number;
  pendingPurchases: number;
};

export async function getPurchasesSummaryByDateRange(startDate: string, endDate: string) {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    
    // Total purchases, spent, and statuses
    const purchaseStats = await database.getFirstAsync<{
      totalPurchases: number;
      totalSpent: number;
      paidPurchases: number;
      pendingPurchases: number;
    }>(
      `SELECT 
         COUNT(id) as totalPurchases,
         SUM(total) as totalSpent,
         SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) as paidPurchases,
         SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) as pendingPurchases
       FROM purchases
       WHERE created_at >= ? AND created_at <= ?`,
      [startDate, endDate]
    );

    // Total units from purchase_items joined with purchases
    const unitsStats = await database.getFirstAsync<{ totalUnits: number }>(
      `SELECT SUM(i.quantity) as totalUnits
       FROM purchase_items i
       INNER JOIN purchases p ON p.id = i.purchase_id
       WHERE p.created_at >= ? AND p.created_at <= ?`,
      [startDate, endDate]
    );

    return {
      totalPurchases: purchaseStats?.totalPurchases ?? 0,
      totalSpent: purchaseStats?.totalSpent ?? 0,
      totalUnitsPurchased: unitsStats?.totalUnits ?? 0,
      paidPurchases: purchaseStats?.paidPurchases ?? 0,
      pendingPurchases: purchaseStats?.pendingPurchases ?? 0,
    };
  } catch (error) {
    throw error;
  }
}

