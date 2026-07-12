import type { StoreSettings } from '../types/storeSettings';
import { getDatabase, initializeDatabase } from './database';

const SETTINGS_ID = 'store-settings';

type SettingsRow = {
  id: string;
  business_name: string;
  owner_name: string;
  phone: string;
  address: string;
  tax_id: string;
  ticket_message: string;
  currency: string;
  low_stock_limit: number;
  updated_at: string;
};

function toStoreSettings(row: SettingsRow): StoreSettings {
  return {
    id: row.id,
    businessName: row.business_name,
    ownerName: row.owner_name ?? '',
    phone: row.phone ?? '',
    address: row.address ?? '',
    taxId: row.tax_id ?? '',
    ticketMessage: row.ticket_message ?? '',
    currency: row.currency,
    lowStockLimit: Number(row.low_stock_limit),
    updatedAt: row.updated_at,
  };
}

function getDefaultSettings(): StoreSettings {
  return {
    id: SETTINGS_ID,
    businessName: 'Ferretería POS',
    ownerName: '',
    phone: '',
    address: '',
    taxId: '',
    ticketMessage: 'Gracias por su compra',
    currency: 'MXN',
    lowStockLimit: 5,
    updatedAt: new Date().toISOString(),
  };
}

export async function getStoreSettings(): Promise<StoreSettings> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const row = await database.getFirstAsync<SettingsRow>(
      'SELECT * FROM store_settings WHERE id = ?',
      [SETTINGS_ID],
    );

    if (row) {
      return toStoreSettings(row);
    }

    const defaults = getDefaultSettings();

    await database.runAsync(
      `INSERT INTO store_settings (id, business_name, owner_name, phone, address, tax_id, ticket_message, currency, low_stock_limit, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        defaults.id,
        defaults.businessName,
        defaults.ownerName,
        defaults.phone,
        defaults.address,
        defaults.taxId,
        defaults.ticketMessage,
        defaults.currency,
        defaults.lowStockLimit,
        defaults.updatedAt,
      ],
    );

    return defaults;
  } catch (error) {
    throw error;
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  try {
    await initializeDatabase();
    const database = await getDatabase();

    const now = new Date().toISOString();

    await database.runAsync(
      `INSERT OR REPLACE INTO store_settings (id, business_name, owner_name, phone, address, tax_id, ticket_message, currency, low_stock_limit, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        SETTINGS_ID,
        settings.businessName,
        settings.ownerName,
        settings.phone,
        settings.address,
        settings.taxId,
        settings.ticketMessage,
        settings.currency,
        settings.lowStockLimit,
        now,
      ],
    );
  } catch (error) {
    throw error;
  }
}
