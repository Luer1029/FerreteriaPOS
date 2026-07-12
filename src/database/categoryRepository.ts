import type { Category } from '../types/category';
import { getDatabase, initializeDatabase } from './database';

type CategoryRow = {
  id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
};

function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const DEFAULT_CATEGORIES = [
  'Herramientas',
  'Pinturas',
  'Electricidad',
  'Plomería',
  'Tornillería',
];

export async function seedDefaultCategories(): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const countResult = await database.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM categories',
    );

    if (Number(countResult?.total ?? 0) > 0) return;

    const now = new Date().toISOString();
    for (const name of DEFAULT_CATEGORIES) {
      const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      await database.runAsync(
        'INSERT INTO categories (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [id, name, '', now, now],
      );
    }
  } catch (error) {
    throw error;
  }
}

export async function getAllCategories(): Promise<Category[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<CategoryRow>(
      'SELECT * FROM categories ORDER BY name COLLATE NOCASE',
    );
    return rows.map(toCategory);
  } catch (error) {
    throw error;
  }
}

export async function getCategoryById(id: string): Promise<Category | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<CategoryRow>(
      'SELECT * FROM categories WHERE id = ?',
      [id],
    );
    return row ? toCategory(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function getCategoryByName(name: string): Promise<Category | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<CategoryRow>(
      'SELECT * FROM categories WHERE TRIM(name) = TRIM(?) COLLATE NOCASE',
      [name.trim()],
    );
    return row ? toCategory(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function insertCategory(category: Category): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const existing = await getCategoryByName(category.name);
    if (existing) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }

    await database.runAsync(
      'INSERT INTO categories (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [category.id, category.name.trim(), category.description.trim(), category.createdAt, category.updatedAt],
    );
  } catch (error) {
    throw error;
  }
}

export async function updateCategory(category: Category): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const existing = await getCategoryByName(category.name);
    if (existing && existing.id !== category.id) {
      throw new Error('Ya existe otra categoría con ese nombre.');
    }

    await database.runAsync(
      'UPDATE categories SET name = ?, description = ?, updated_at = ? WHERE id = ?',
      [category.name.trim(), category.description.trim(), new Date().toISOString(), category.id],
    );
  } catch (error) {
    throw error;
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync('DELETE FROM categories WHERE id = ?', [id]);
  } catch (error) {
    throw error;
  }
}

export async function countProductsByCategory(categoryName: string): Promise<number> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const result = await database.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM products WHERE TRIM(category) = TRIM(?) COLLATE NOCASE',
      [categoryName.trim()],
    );
    return Number(result?.total ?? 0);
  } catch (error) {
    throw error;
  }
}
