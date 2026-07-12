import { randomUUID } from 'expo-crypto';
import type { Customer, CreateCustomerInput, UpdateCustomerInput } from '../types/customer';
import { getDatabase, initializeDatabase } from './database';

type CustomerRow = {
  id: string;
  name: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  tax_id: string | null;
  notes: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
};

function toCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    businessName: row.business_name ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    address: row.address ?? '',
    taxId: row.tax_id ?? '',
    notes: row.notes ?? '',
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getAllCustomers(): Promise<Customer[]> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const rows = await db.getAllAsync<CustomerRow>(
      'SELECT * FROM customers ORDER BY name ASC'
    );
    return rows.map(toCustomer);
  } catch (error) {
    throw error;
  }
}

export async function getActiveCustomers(): Promise<Customer[]> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const rows = await db.getAllAsync<CustomerRow>(
      'SELECT * FROM customers WHERE is_active = 1 ORDER BY name ASC'
    );
    return rows.map(toCustomer);
  } catch (error) {
    throw error;
  }
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const row = await db.getFirstAsync<CustomerRow>(
      'SELECT * FROM customers WHERE id = ?',
      [id]
    );
    return row ? toCustomer(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function getCustomerByPhone(phone: string): Promise<Customer | null> {
  if (!phone.trim()) return null;
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const row = await db.getFirstAsync<CustomerRow>(
      'SELECT * FROM customers WHERE phone = ?',
      [phone.trim()]
    );
    return row ? toCustomer(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function createCustomer(input: CreateCustomerInput): Promise<Customer> {
  try {
    await initializeDatabase();
    const db = await getDatabase();

    const phone = input.phone.trim();
    const taxId = input.taxId.trim();

    if (phone) {
      const existingPhone = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM customers WHERE phone = ?', [phone]
      );
      if (existingPhone) throw new Error('Ya existe un cliente con este teléfono.');
    }

    if (taxId) {
      const existingTax = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM customers WHERE LOWER(REPLACE(tax_id, " ", "")) = LOWER(REPLACE(?, " ", ""))',
        [taxId]
      );
      if (existingTax) throw new Error('Ya existe un cliente con este RFC.');
    }

    const id = randomUUID();
    const now = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO customers (id, name, business_name, phone, email, address, tax_id, notes, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.businessName.trim() || null,
        phone || null,
        input.email.trim() || null,
        input.address.trim() || null,
        taxId || null,
        input.notes.trim() || null,
        now,
        now,
      ]
    );

    return (await getCustomerById(id))!;
  } catch (error) {
    throw error;
  }
}

export async function updateCustomer(input: UpdateCustomerInput): Promise<Customer> {
  try {
    await initializeDatabase();
    const db = await getDatabase();

    const phone = input.phone.trim();
    const taxId = input.taxId.trim();

    if (phone) {
      const existingPhone = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM customers WHERE phone = ? AND id != ?', [phone, input.id]
      );
      if (existingPhone) throw new Error('Ya existe otro cliente con este teléfono.');
    }

    if (taxId) {
      const existingTax = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM customers WHERE LOWER(REPLACE(tax_id, " ", "")) = LOWER(REPLACE(?, " ", "")) AND id != ?',
        [taxId, input.id]
      );
      if (existingTax) throw new Error('Ya existe otro cliente con este RFC.');
    }

    const now = new Date().toISOString();

    await db.runAsync(
      `UPDATE customers 
       SET name = ?, business_name = ?, phone = ?, email = ?, address = ?, tax_id = ?, notes = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.name.trim(),
        input.businessName.trim() || null,
        phone || null,
        input.email.trim() || null,
        input.address.trim() || null,
        taxId || null,
        input.notes.trim() || null,
        input.isActive ? 1 : 0,
        now,
        input.id
      ]
    );

    return (await getCustomerById(input.id))!;
  } catch (error) {
    throw error;
  }
}

export async function activateCustomer(id: string): Promise<void> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    await db.runAsync('UPDATE customers SET is_active = 1, updated_at = ? WHERE id = ?', [new Date().toISOString(), id]);
  } catch (error) {
    throw error;
  }
}

export async function deactivateCustomer(id: string): Promise<void> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    await db.runAsync('UPDATE customers SET is_active = 0, updated_at = ? WHERE id = ?', [new Date().toISOString(), id]);
  } catch (error) {
    throw error;
  }
}

export async function countSalesByCustomer(customerId: string): Promise<number> {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM sales WHERE customer_id = ?',
      [customerId]
    );
    return row?.count ?? 0;
  } catch (error) {
    throw error;
  }
}

export async function getCustomerSalesSummary(customerId: string) {
  try {
    await initializeDatabase();
    const db = await getDatabase();
    const row = await db.getFirstAsync<{
      salesCount: number;
      totalSpent: number;
      lastPurchaseAt: string | null;
    }>(`
      SELECT 
        COUNT(id) as salesCount,
        COALESCE(SUM(total), 0) as totalSpent,
        MAX(created_at) as lastPurchaseAt
      FROM sales
      WHERE customer_id = ?
    `, [customerId]);

    return {
      salesCount: row?.salesCount ?? 0,
      totalSpent: row?.totalSpent ?? 0,
      lastPurchaseAt: row?.lastPurchaseAt ?? null,
    };
  } catch (error) {
    throw error;
  }
}
