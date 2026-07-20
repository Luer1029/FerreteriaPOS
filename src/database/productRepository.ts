import type { Product } from '../types/product';
import type { UnitCode } from '../types/unitOfMeasure';
import { getDatabase, initializeDatabase } from './database';

type ProductRow = {
  id: string;
  name: string;
  barcode: string;
  price: number;
  cost_price: number;
  stock: number;
  category: string;
  unit_code: string;
  minimum_sale_quantity: number;
  quantity_step: number;
};

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    barcode: row.barcode,
    price: Number(row.price),
    costPrice: Number(row.cost_price ?? 0),
    stock: Number(row.stock),
    category: row.category,
    unitCode: (row.unit_code as UnitCode) || 'piece',
    minimumSaleQuantity: Number(row.minimum_sale_quantity ?? 1),
    quantityStep: Number(row.quantity_step ?? 1),
  };
}

export async function getAllProducts(): Promise<Product[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<ProductRow>(
      'SELECT id, name, barcode, price, cost_price, stock, category, unit_code, minimum_sale_quantity, quantity_step FROM products ORDER BY name COLLATE NOCASE',
    );
    return rows.map(toProduct);
  } catch (error) {
    throw error;
  }
}

export async function getProductById(id: string): Promise<Product | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<ProductRow>(
      'SELECT id, name, barcode, price, cost_price, stock, category, unit_code, minimum_sale_quantity, quantity_step FROM products WHERE id = ?',
      [id],
    );
    return row ? toProduct(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function getProductByBarcode(barcode: string): Promise<Product | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<ProductRow>(
      'SELECT id, name, barcode, price, cost_price, stock, category, unit_code, minimum_sale_quantity, quantity_step FROM products WHERE barcode = ?',
      [barcode],
    );
    return row ? toProduct(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function insertProduct(product: Product): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const now = new Date().toISOString();
    await database.runAsync(
      'INSERT INTO products (id, name, barcode, price, cost_price, stock, category, unit_code, minimum_sale_quantity, quantity_step, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [product.id, product.name, product.barcode, product.price, product.costPrice, product.stock, product.category, product.unitCode, product.minimumSaleQuantity, product.quantityStep, now, now],
    );
  } catch (error) {
    throw error;
  }
}

export async function updateProduct(product: Product): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync(
      'UPDATE products SET name = ?, barcode = ?, price = ?, cost_price = ?, stock = ?, category = ?, unit_code = ?, minimum_sale_quantity = ?, quantity_step = ?, updated_at = ? WHERE id = ?',
      [product.name, product.barcode, product.price, product.costPrice, product.stock, product.category, product.unitCode, product.minimumSaleQuantity, product.quantityStep, new Date().toISOString(), product.id],
    );
  } catch (error) {
    throw error;
  }
}

export async function deleteProduct(id: string): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync('DELETE FROM products WHERE id = ?', [id]);
  } catch (error) {
    throw error;
  }
}

