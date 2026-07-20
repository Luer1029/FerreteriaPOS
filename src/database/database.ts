import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'ferreteria_pos.db';

let databasePromise: Promise<SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLiteDatabase> {
  try {
    if (!databasePromise) {
      databasePromise = openDatabaseAsync(DATABASE_NAME);
    }

    return await databasePromise;
  } catch (error) {
    databasePromise = null;
    throw error;
  }
}

export async function closeDatabase(): Promise<void> {
  if (databasePromise) {
    const db = await databasePromise;
    await db.closeAsync();
    databasePromise = null;
  }
}

export async function initializeDatabase(): Promise<void> {
  try {
    const database = await getDatabase();

    await database.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        role TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        barcode TEXT NOT NULL UNIQUE,
        price REAL NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        category TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY NOT NULL,
        folio TEXT NOT NULL UNIQUE,
        subtotal REAL NOT NULL,
        total REAL NOT NULL,
        payment_method TEXT NOT NULL,
        amount_received REAL,
        change_amount REAL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sale_items (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        barcode TEXT NOT NULL,
        unit_price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        subtotal REAL NOT NULL,
        FOREIGN KEY(sale_id) REFERENCES sales(id)
      );
      CREATE TABLE IF NOT EXISTS inventory_movements (
        id TEXT PRIMARY KEY NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        movement_type TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        previous_stock INTEGER NOT NULL,
        new_stock INTEGER NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(product_id) REFERENCES products(id)
      );
      CREATE TABLE IF NOT EXISTS store_settings (
        id TEXT PRIMARY KEY NOT NULL,
        business_name TEXT NOT NULL,
        owner_name TEXT,
        phone TEXT,
        address TEXT,
        tax_id TEXT,
        ticket_message TEXT,
        currency TEXT NOT NULL DEFAULT 'MXN',
        low_stock_limit INTEGER NOT NULL DEFAULT 5,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY NOT NULL,
        business_name TEXT NOT NULL,
        contact_name TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        tax_id TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS purchases (
        id TEXT PRIMARY KEY NOT NULL,
        folio TEXT NOT NULL UNIQUE,
        supplier_id TEXT NOT NULL,
        supplier_name TEXT NOT NULL,
        subtotal REAL NOT NULL,
        total REAL NOT NULL,
        payment_status TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY(supplier_id) REFERENCES suppliers(id)
      );
      CREATE TABLE IF NOT EXISTS purchase_items (
        id TEXT PRIMARY KEY NOT NULL,
        purchase_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        barcode TEXT NOT NULL,
        unit_cost REAL NOT NULL,
        quantity INTEGER NOT NULL,
        subtotal REAL NOT NULL,
        previous_stock INTEGER NOT NULL,
        new_stock INTEGER NOT NULL,
        FOREIGN KEY(purchase_id) REFERENCES purchases(id)
      );
      CREATE TABLE IF NOT EXISTS cash_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        folio TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL,
        opening_amount REAL NOT NULL,
        expected_cash REAL NOT NULL DEFAULT 0,
        counted_cash REAL,
        difference REAL,
        total_cash_sales REAL NOT NULL DEFAULT 0,
        total_card_sales REAL NOT NULL DEFAULT 0,
        total_transfer_sales REAL NOT NULL DEFAULT 0,
        total_other_income REAL NOT NULL DEFAULT 0,
        total_expenses REAL NOT NULL DEFAULT 0,
        notes TEXT,
        opened_at TEXT NOT NULL,
        closed_at TEXT,
        user_id TEXT,
        user_name TEXT
      );
      CREATE TABLE IF NOT EXISTS cash_movements (
        id TEXT PRIMARY KEY NOT NULL,
        cash_session_id TEXT NOT NULL,
        movement_type TEXT NOT NULL,
        amount REAL NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        user_id TEXT,
        user_name TEXT,
        reference_type TEXT,
        reference_id TEXT,
        FOREIGN KEY(cash_session_id) REFERENCES cash_sessions(id)
      );
      CREATE TABLE IF NOT EXISTS sale_returns (
        id TEXT PRIMARY KEY NOT NULL,
        folio TEXT NOT NULL UNIQUE,
        sale_id TEXT NOT NULL,
        sale_folio TEXT NOT NULL,
        total_refund REAL NOT NULL,
        refund_method TEXT NOT NULL,
        reason TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        cash_session_id TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(sale_id) REFERENCES sales(id)
      );
      CREATE TABLE IF NOT EXISTS sale_return_items (
        id TEXT PRIMARY KEY NOT NULL,
        return_id TEXT NOT NULL,
        sale_item_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        barcode TEXT NOT NULL,
        unit_price REAL NOT NULL,
        unit_cost REAL NOT NULL,
        quantity INTEGER NOT NULL,
        subtotal REAL NOT NULL,
        previous_stock INTEGER NOT NULL,
        new_stock INTEGER NOT NULL,
        FOREIGN KEY(return_id) REFERENCES sale_returns(id)
      );
      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        business_name TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        tax_id TEXT,
        notes TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS credit_sales (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL UNIQUE,
        sale_folio TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        original_amount REAL NOT NULL,
        paid_amount REAL NOT NULL DEFAULT 0,
        pending_amount REAL NOT NULL,
        status TEXT NOT NULL,
        due_date TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY(sale_id) REFERENCES sales(id),
        FOREIGN KEY(customer_id) REFERENCES customers(id)
      );
      CREATE TABLE IF NOT EXISTS customer_payments (
        id TEXT PRIMARY KEY NOT NULL,
        folio TEXT NOT NULL UNIQUE,
        customer_id TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        credit_sale_id TEXT,
        amount REAL NOT NULL,
        payment_method TEXT NOT NULL,
        cash_session_id TEXT,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY(customer_id) REFERENCES customers(id),
        FOREIGN KEY(credit_sale_id) REFERENCES credit_sales(id)
      );
    `);

    await runMigrations(database);
  } catch (error) {
    throw error;
  }
}

async function runMigrations(database: SQLiteDatabase): Promise<void> {
  // Migration: add cost_price column to products if it doesn't exist
  const columns = await database.getAllAsync<{ name: string }>(
    'PRAGMA table_info(products)',
  );
  const columnNames = columns.map((col) => col.name.toLowerCase());

  if (!columnNames.includes('cost_price')) {
    try { await database.execAsync('ALTER TABLE products ADD COLUMN cost_price REAL NOT NULL DEFAULT 0'); } catch (e) { }
  }
  if (!columnNames.includes('unit_code')) {
    try { await database.execAsync("ALTER TABLE products ADD COLUMN unit_code TEXT NOT NULL DEFAULT 'piece'"); } catch (e) { }
  }
  if (!columnNames.includes('minimum_sale_quantity')) {
    try { await database.execAsync('ALTER TABLE products ADD COLUMN minimum_sale_quantity REAL NOT NULL DEFAULT 1'); } catch (e) { }
  }
  if (!columnNames.includes('quantity_step')) {
    try { await database.execAsync('ALTER TABLE products ADD COLUMN quantity_step REAL NOT NULL DEFAULT 1'); } catch (e) { }
  }

  // Migration: add unit_cost, total_cost, profit columns to sale_items
  const saleItemsColumns = await database.getAllAsync<{ name: string }>(
    'PRAGMA table_info(sale_items)',
  );
  const saleItemsColumnNames = saleItemsColumns.map((col) => col.name.toLowerCase());

  if (!saleItemsColumnNames.includes('unit_cost')) {
    try { await database.execAsync('ALTER TABLE sale_items ADD COLUMN unit_cost REAL NOT NULL DEFAULT 0;'); } catch (e) { }
  }
  if (!saleItemsColumnNames.includes('total_cost')) {
    try { await database.execAsync('ALTER TABLE sale_items ADD COLUMN total_cost REAL NOT NULL DEFAULT 0;'); } catch (e) { }
  }
  if (!saleItemsColumnNames.includes('profit')) {
    try { await database.execAsync('ALTER TABLE sale_items ADD COLUMN profit REAL NOT NULL DEFAULT 0;'); } catch (e) { }
  }

  // Migration: add cash_session_id to sales
  const salesColumns = await database.getAllAsync<{ name: string }>(
    'PRAGMA table_info(sales)',
  );
  const salesColumnNames = salesColumns.map((col) => col.name.toLowerCase());

  if (!salesColumnNames.includes('cash_session_id')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN cash_session_id TEXT;'); } catch (e) { }
  }
  if (!salesColumnNames.includes('user_id')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN user_id TEXT;'); } catch (e) { }
  }
  if (!salesColumnNames.includes('user_name')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN user_name TEXT;'); } catch (e) { }
  }
  if (!salesColumnNames.includes('customer_id')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN customer_id TEXT;'); } catch (e) { }
  }
  if (!salesColumnNames.includes('customer_name')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN customer_name TEXT;'); } catch (e) { }
  }
  if (!salesColumnNames.includes('sale_type')) {
    try { await database.execAsync("ALTER TABLE sales ADD COLUMN sale_type TEXT NOT NULL DEFAULT 'cash';"); } catch (e) { }
  }
  if (!salesColumnNames.includes('credit_status')) {
    try { await database.execAsync('ALTER TABLE sales ADD COLUMN credit_status TEXT;'); } catch (e) { }
  }

  // Migration: add user_id, user_name to inventory_movements
  const inventoryColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(inventory_movements)');
  const inventoryColumnNames = inventoryColumns.map((col) => col.name.toLowerCase());
  if (!inventoryColumnNames.includes('user_id')) {
    try { await database.execAsync('ALTER TABLE inventory_movements ADD COLUMN user_id TEXT;'); } catch (e) { }
  }
  if (!inventoryColumnNames.includes('user_name')) {
    try { await database.execAsync('ALTER TABLE inventory_movements ADD COLUMN user_name TEXT;'); } catch (e) { }
  }

  // Migration: add user_id, user_name to purchases
  const purchasesColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(purchases)');
  const purchasesColumnNames = purchasesColumns.map((col) => col.name.toLowerCase());
  if (!purchasesColumnNames.includes('user_id')) {
    try { await database.execAsync('ALTER TABLE purchases ADD COLUMN user_id TEXT;'); } catch (e) { }
  }
  if (!purchasesColumnNames.includes('user_name')) {
    try { await database.execAsync('ALTER TABLE purchases ADD COLUMN user_name TEXT;'); } catch (e) { }
  }

  // Migration: add user columns to cash_sessions
  const cashSessionsColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(cash_sessions)');
  const cashSessionsColumnNames = cashSessionsColumns.map((col) => col.name.toLowerCase());
  if (!cashSessionsColumnNames.includes('user_id')) {
    try { await database.execAsync('ALTER TABLE cash_sessions ADD COLUMN user_id TEXT;'); } catch (e) { }
  }
  if (!cashSessionsColumnNames.includes('user_name')) {
    try { await database.execAsync('ALTER TABLE cash_sessions ADD COLUMN user_name TEXT;'); } catch (e) { }
  }

  // Migration: add user columns to cash_movements
  const cashMovementsColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(cash_movements)');
  const cashMovementsColumnNames = cashMovementsColumns.map((col) => col.name.toLowerCase());
  if (!cashMovementsColumnNames.includes('user_id')) {
    try { await database.execAsync('ALTER TABLE cash_movements ADD COLUMN user_id TEXT;'); } catch (e) { }
  }
  if (!cashMovementsColumnNames.includes('user_name')) {
    try { await database.execAsync('ALTER TABLE cash_movements ADD COLUMN user_name TEXT;'); } catch (e) { }
  }
  if (!cashMovementsColumnNames.includes('reference_type')) {
    try { await database.execAsync('ALTER TABLE cash_movements ADD COLUMN reference_type TEXT;'); } catch (e) { }
  }
  if (!cashMovementsColumnNames.includes('reference_id')) {
    try { await database.execAsync('ALTER TABLE cash_movements ADD COLUMN reference_id TEXT;'); } catch (e) { }
  }
}

