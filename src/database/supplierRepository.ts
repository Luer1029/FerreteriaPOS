import type { Supplier } from '../types/supplier';
import { getDatabase, initializeDatabase } from './database';

type SupplierRow = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string;
  email: string;
  address: string;
  tax_id: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

function toSupplier(row: SupplierRow): Supplier {
  return {
    id: row.id,
    businessName: row.business_name,
    contactName: row.contact_name ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    address: row.address ?? '',
    taxId: row.tax_id ?? '',
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isValidEmail(email: string): boolean {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function getSupplierByBusinessName(businessName: string): Promise<Supplier | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<SupplierRow>(
      'SELECT * FROM suppliers WHERE TRIM(business_name) = TRIM(?) COLLATE NOCASE',
      [businessName.trim()],
    );
    return row ? toSupplier(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function getAllSuppliers(): Promise<Supplier[]> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const rows = await database.getAllAsync<SupplierRow>(
      'SELECT * FROM suppliers ORDER BY business_name COLLATE NOCASE',
    );
    return rows.map(toSupplier);
  } catch (error) {
    throw error;
  }
}

export async function getSupplierById(id: string): Promise<Supplier | null> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    const row = await database.getFirstAsync<SupplierRow>(
      'SELECT * FROM suppliers WHERE id = ?',
      [id],
    );
    return row ? toSupplier(row) : null;
  } catch (error) {
    throw error;
  }
}

export async function insertSupplier(supplier: Supplier): Promise<void> {
  try {
    if (!supplier.businessName.trim()) {
      throw new Error('El nombre comercial es obligatorio.');
    }
    if (supplier.email.trim() && !isValidEmail(supplier.email.trim())) {
      throw new Error('El correo electrónico no tiene un formato válido.');
    }

    const existing = await getSupplierByBusinessName(supplier.businessName);
    if (existing) {
      throw new Error('Ya existe un proveedor con ese nombre comercial.');
    }

    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync(
      `INSERT INTO suppliers (id, business_name, contact_name, phone, email, address, tax_id, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        supplier.id,
        supplier.businessName.trim(),
        supplier.contactName.trim(),
        supplier.phone.trim(),
        supplier.email.trim(),
        supplier.address.trim(),
        supplier.taxId.trim(),
        supplier.notes.trim(),
        supplier.createdAt,
        supplier.updatedAt,
      ],
    );
  } catch (error) {
    throw error;
  }
}

export async function updateSupplier(supplier: Supplier): Promise<void> {
  try {
    if (!supplier.businessName.trim()) {
      throw new Error('El nombre comercial es obligatorio.');
    }
    if (supplier.email.trim() && !isValidEmail(supplier.email.trim())) {
      throw new Error('El correo electrónico no tiene un formato válido.');
    }

    const existing = await getSupplierByBusinessName(supplier.businessName);
    if (existing && existing.id !== supplier.id) {
      throw new Error('Ya existe otro proveedor con ese nombre comercial.');
    }

    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync(
      `UPDATE suppliers SET business_name = ?, contact_name = ?, phone = ?, email = ?, address = ?, tax_id = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        supplier.businessName.trim(),
        supplier.contactName.trim(),
        supplier.phone.trim(),
        supplier.email.trim(),
        supplier.address.trim(),
        supplier.taxId.trim(),
        supplier.notes.trim(),
        new Date().toISOString(),
        supplier.id,
      ],
    );
  } catch (error) {
    throw error;
  }
}

// TODO: Cuando se implemente el módulo de compras, verificar aquí si el proveedor
// tiene compras asociadas antes de permitir la eliminación.
// Si existen compras relacionadas, lanzar un error:
// throw new Error('No se puede eliminar el proveedor porque tiene compras asociadas.');
export async function deleteSupplier(id: string): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();
    await database.runAsync('DELETE FROM suppliers WHERE id = ?', [id]);
  } catch (error) {
    throw error;
  }
}
