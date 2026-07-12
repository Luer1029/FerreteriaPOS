import { getDatabase } from './database';
import type { CashSession, CashMovement, CashMovementType, CashSessionSummary } from '../types/cashRegister';

export async function getOpenCashSession(): Promise<CashSession | null> {
  const db = await getDatabase();
  const session = await db.getFirstAsync<any>(
    'SELECT * FROM cash_sessions WHERE status = ?',
    ['open']
  );

  if (!session) return null;

  const summary = await getCashSessionSummary(session.id);

  return {
    id: session.id,
    folio: session.folio,
    status: session.status,
    openingAmount: session.opening_amount,
    expectedCash: summary.expectedCash,
    countedCash: session.counted_cash,
    difference: session.difference,
    totalCashSales: summary.cashSalesTotal,
    totalCardSales: summary.cardSalesTotal,
    totalTransferSales: summary.transferSalesTotal,
    totalOtherIncome: summary.otherIncome,
    totalExpenses: summary.expenses,
    notes: session.notes || '',
    openedAt: session.opened_at,
    closedAt: session.closed_at,
    userId: session.user_id,
    userName: session.user_name,
  };
}

export async function getCashSessionById(id: string): Promise<CashSession | null> {
  const db = await getDatabase();
  const session = await db.getFirstAsync<any>(
    'SELECT * FROM cash_sessions WHERE id = ?',
    [id]
  );

  if (!session) return null;

  return {
    id: session.id,
    folio: session.folio,
    status: session.status,
    openingAmount: session.opening_amount,
    expectedCash: session.expected_cash,
    countedCash: session.counted_cash,
    difference: session.difference,
    totalCashSales: session.total_cash_sales,
    totalCardSales: session.total_card_sales,
    totalTransferSales: session.total_transfer_sales,
    totalOtherIncome: session.total_other_income,
    totalExpenses: session.total_expenses,
    notes: session.notes || '',
    openedAt: session.opened_at,
    closedAt: session.closed_at,
    userId: session.user_id,
    userName: session.user_name,
  };
}

export async function getAllCashSessions(): Promise<CashSession[]> {
  const db = await getDatabase();
  const sessions = await db.getAllAsync<any>(
    'SELECT * FROM cash_sessions ORDER BY opened_at DESC'
  );

  return sessions.map(session => ({
    id: session.id,
    folio: session.folio,
    status: session.status,
    openingAmount: session.opening_amount,
    expectedCash: session.expected_cash,
    countedCash: session.counted_cash,
    difference: session.difference,
    totalCashSales: session.total_cash_sales,
    totalCardSales: session.total_card_sales,
    totalTransferSales: session.total_transfer_sales,
    totalOtherIncome: session.total_other_income,
    totalExpenses: session.total_expenses,
    notes: session.notes || '',
    openedAt: session.opened_at,
    closedAt: session.closed_at,
    userId: session.user_id,
    userName: session.user_name,
  }));
}

export async function getCashSessionsByDateRange(startDate: string, endDate: string): Promise<CashSession[]> {
  const db = await getDatabase();
  const sessions = await db.getAllAsync<any>(
    'SELECT * FROM cash_sessions WHERE date(opened_at) >= date(?) AND date(opened_at) <= date(?) ORDER BY opened_at DESC',
    [startDate, endDate]
  );

  return sessions.map(session => ({
    id: session.id,
    folio: session.folio,
    status: session.status,
    openingAmount: session.opening_amount,
    expectedCash: session.expected_cash,
    countedCash: session.counted_cash,
    difference: session.difference,
    totalCashSales: session.total_cash_sales,
    totalCardSales: session.total_card_sales,
    totalTransferSales: session.total_transfer_sales,
    totalOtherIncome: session.total_other_income,
    totalExpenses: session.total_expenses,
    notes: session.notes || '',
    openedAt: session.opened_at,
    closedAt: session.closed_at,
    userId: session.user_id,
    userName: session.user_name,
  }));
}

export async function openCashSession(openingAmount: number, notes: string = '', userId?: string, userName?: string): Promise<void> {
  if (openingAmount < 0) {
    throw new Error('El fondo inicial no puede ser negativo.');
  }

  const openSession = await getOpenCashSession();
  if (openSession) {
    throw new Error('Ya existe una sesión de caja abierta.');
  }

  const db = await getDatabase();
  const timestamp = Date.now().toString();
  const id = `${timestamp}-${Math.random().toString(36).slice(2, 8)}`;
  
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  
  const folio = `CAJA-${yyyy}${mm}${dd}-${hh}${min}${ss}`;
  const openedAt = now.toISOString();

  await db.runAsync(
    `INSERT INTO cash_sessions (
      id, folio, status, opening_amount, expected_cash, notes, opened_at, user_id, user_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      folio,
      'open',
      openingAmount,
      openingAmount,
      notes,
      openedAt,
      userId || null,
      userName || null
    ]
  );
}

export async function createCashMovement(
  cashSessionId: string,
  movementType: CashMovementType,
  amount: number,
  reason: string,
  userId?: string,
  userName?: string
): Promise<void> {
  if (amount <= 0) {
    throw new Error('El monto debe ser mayor a 0.');
  }
  if (!reason.trim()) {
    throw new Error('Debes proporcionar un motivo.');
  }
  if (movementType !== 'income' && movementType !== 'expense') {
    throw new Error('El tipo de movimiento es inválido.');
  }

  const db = await getDatabase();
  
  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<any>(
      'SELECT status FROM cash_sessions WHERE id = ?',
      [cashSessionId]
    );

    if (!session || session.status !== 'open') {
      throw new Error('No existe una sesión abierta para registrar el movimiento.');
    }

    const timestamp = Date.now().toString();
    const id = `${timestamp}-${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = new Date().toISOString();

    await db.runAsync(
      `INSERT INTO cash_movements (
        id, cash_session_id, movement_type, amount, reason, created_at, user_id, user_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, cashSessionId, movementType, amount, reason, createdAt, userId || null, userName || null]
    );

    // Update session running totals manually just in case, though getCashSessionSummary calculates it from scratch
    if (movementType === 'income') {
      await db.runAsync(
        'UPDATE cash_sessions SET total_other_income = total_other_income + ? WHERE id = ?',
        [amount, cashSessionId]
      );
    } else {
      await db.runAsync(
        'UPDATE cash_sessions SET total_expenses = total_expenses + ? WHERE id = ?',
        [amount, cashSessionId]
      );
    }
  });
}

export async function getCashMovementsBySession(cashSessionId: string): Promise<CashMovement[]> {
  const db = await getDatabase();
  const movements = await db.getAllAsync<any>(
    'SELECT * FROM cash_movements WHERE cash_session_id = ? ORDER BY created_at DESC',
    [cashSessionId]
  );

  return movements.map(mov => ({
    id: mov.id,
    cashSessionId: mov.cash_session_id,
    movementType: mov.movement_type,
    amount: mov.amount,
    reason: mov.reason,
    createdAt: mov.created_at,
    userId: mov.user_id,
    userName: mov.user_name,
  }));
}

export async function getCashSessionSummary(cashSessionId: string): Promise<CashSessionSummary> {
  const db = await getDatabase();
  
  const session = await db.getFirstAsync<{ opening_amount: number }>(
    'SELECT opening_amount FROM cash_sessions WHERE id = ?',
    [cashSessionId]
  );
  
  if (!session) {
    throw new Error('Sesión de caja no encontrada.');
  }
  
  const openingAmount = session.opening_amount;

  const salesTotals = await db.getAllAsync<{ payment_method: string; total_sales: number; sales_count: number }>(
    `SELECT payment_method, SUM(total) as total_sales, COUNT(id) as sales_count
     FROM sales 
     WHERE cash_session_id = ? 
     GROUP BY payment_method`,
    [cashSessionId]
  );

  let cashSalesCount = 0;
  let cashSalesTotal = 0;
  let cardSalesCount = 0;
  let cardSalesTotal = 0;
  let transferSalesCount = 0;
  let transferSalesTotal = 0;

  for (const row of salesTotals) {
    if (row.payment_method === 'cash') {
      cashSalesTotal = row.total_sales;
      cashSalesCount = row.sales_count;
    } else if (row.payment_method === 'card') {
      cardSalesTotal = row.total_sales;
      cardSalesCount = row.sales_count;
    } else if (row.payment_method === 'transfer') {
      transferSalesTotal = row.total_sales;
      transferSalesCount = row.sales_count;
    }
  }

  const movementsTotals = await db.getAllAsync<{ movement_type: string; total_amount: number }>(
    `SELECT movement_type, SUM(amount) as total_amount
     FROM cash_movements
     WHERE cash_session_id = ?
     GROUP BY movement_type`,
    [cashSessionId]
  );

  let otherIncome = 0;
  let expenses = 0;

  for (const row of movementsTotals) {
    if (row.movement_type === 'income') {
      otherIncome = row.total_amount;
    } else if (row.movement_type === 'expense') {
      expenses = row.total_amount;
    }
  }

  const expectedCash = openingAmount + cashSalesTotal + otherIncome - expenses;

  return {
    cashSalesCount,
    cashSalesTotal,
    cardSalesCount,
    cardSalesTotal,
    transferSalesCount,
    transferSalesTotal,
    otherIncome,
    expenses,
    expectedCash
  };
}

export async function closeCashSession(cashSessionId: string, countedCash: number, notes: string, userId?: string, userName?: string): Promise<void> {
  if (countedCash < 0) {
    throw new Error('El efectivo contado no puede ser negativo.');
  }

  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<any>(
      'SELECT status FROM cash_sessions WHERE id = ?',
      [cashSessionId]
    );

    if (!session || session.status !== 'open') {
      throw new Error('La sesión no existe o ya está cerrada.');
    }

    const summary = await getCashSessionSummary(cashSessionId);
    
    const difference = countedCash - summary.expectedCash;
    const closedAt = new Date().toISOString();

    await db.runAsync(
      `UPDATE cash_sessions SET
        status = ?,
        counted_cash = ?,
        expected_cash = ?,
        difference = ?,
        total_cash_sales = ?,
        total_card_sales = ?,
        total_transfer_sales = ?,
        total_other_income = ?,
        total_expenses = ?,
        notes = ?,
        closed_at = ?
       WHERE id = ?`,
      [
        'closed',
        countedCash,
        summary.expectedCash,
        difference,
        summary.cashSalesTotal,
        summary.cardSalesTotal,
        summary.transferSalesTotal,
        summary.otherIncome,
        summary.expenses,
        notes,
        closedAt,
        cashSessionId
      ]
    );
  });
}
