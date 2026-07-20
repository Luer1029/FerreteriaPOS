import type { SQLiteDatabase } from 'expo-sqlite';

import type { InventoryMovement, InventoryMovementType } from '../types/inventoryMovement';
import { getDatabase, initializeDatabase } from './database';
import { isValidQuantityForProduct } from '../utils/quantity';

type MovementRow = {
  id: string;
  product_id: string;
  product_name: string;
  movement_type: InventoryMovementType;
  quantity: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  created_at: string;
  user_id?: string | null;
  user_name?: string | null;
};

type ProductStockRow = { id: string; name: string; stock: number; unit_code: string; minimum_sale_quantity: number; quantity_step: number; };

function toMovement(row: MovementRow): InventoryMovement {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    type: row.movement_type,
    quantity: Number(row.quantity),
    previousStock: Number(row.previous_stock),
    newStock: Number(row.new_stock),
    reason: row.reason,
    createdAt: row.created_at,
    userId: row.user_id,
    userName: row.user_name,
  };
}

async function insertMovement(database: SQLiteDatabase, movement: InventoryMovement): Promise<void> {
  await database.runAsync(
    'INSERT INTO inventory_movements (id, product_id, product_name, movement_type, quantity, previous_stock, new_stock, reason, created_at, user_id, user_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [movement.id, movement.productId, movement.productName, movement.type, movement.quantity, movement.previousStock, movement.newStock, movement.reason, movement.createdAt, movement.userId || null, movement.userName || null],
  );
}

export async function createInventoryMovement(movement: InventoryMovement): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    await insertMovement(database, movement);
  } catch (error) {
    throw error;
  }
}

export async function getInventoryMovements(): Promise<InventoryMovement[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<MovementRow>(
      'SELECT * FROM inventory_movements ORDER BY created_at DESC',
    );
    return rows.map(toMovement);
  } catch (error) {
    throw error;
  }
}

export async function getInventoryMovementsByProduct(productId: string): Promise<InventoryMovement[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<MovementRow>(
      'SELECT * FROM inventory_movements WHERE product_id = ? ORDER BY created_at DESC',
      [productId],
    );
    return rows.map(toMovement);
  } catch (error) {
    throw error;
  }
}

export async function adjustProductStock(productId: string, movementType: InventoryMovementType, quantity: number, reason: string, userId?: string, userName?: string): Promise<InventoryMovement> {
  try {
    if ((movementType === "entry" || movementType === "exit") && quantity <= 0) throw new Error("La cantidad debe ser mayor que 0.");
    if (movementType === "adjustment" && quantity < 0) throw new Error("La cantidad no puede ser negativa.");
    if (!reason.trim()) throw new Error("El motivo es obligatorio.");

    await initializeDatabase();
    const database = await getDatabase();
    let createdMovement: InventoryMovement | null = null;

    await database.withExclusiveTransactionAsync(async (transaction) => {
      const product = await transaction.getFirstAsync<ProductStockRow>(
        'SELECT id, name, stock, unit_code, minimum_sale_quantity, quantity_step FROM products WHERE id = ?',
        [productId],
      );
      if (!product) throw new Error('Producto no encontrado.');
      
      const validProductConfig = { unitCode: product.unit_code, minimumSaleQuantity: product.minimum_sale_quantity, quantityStep: product.quantity_step };
      // Allow 0 for adjustment, otherwise validate
      if (movementType !== "adjustment" || quantity > 0) {
        if (!isValidQuantityForProduct(quantity, validProductConfig)) {
          throw new Error(`La cantidad ${quantity} no es válida para ${product.name}.`);
        }
      }

      const previousStock = Number(product.stock);
      const newStock = movementType === "entry"
        ? previousStock + quantity
        : movementType === "exit"
          ? previousStock - quantity
          : quantity;

      if (newStock < 0) throw new Error('La salida no puede dejar el stock en negativo.');

      const now = new Date().toISOString();
      createdMovement = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        productId: product.id,
        productName: product.name,
        type: movementType,
        quantity,
        previousStock,
        newStock,
        reason: reason.trim(),
        createdAt: now,
        userId,
        userName,
      };

      await transaction.runAsync(
        'UPDATE products SET stock = ?, updated_at = ? WHERE id = ?',
        [newStock, now, productId],
      );
      await insertMovement(transaction, createdMovement);
    });

    if (!createdMovement) throw new Error('No fue posible crear el movimiento.');
    return createdMovement;
  } catch (error) {
    throw error;
  }
}
