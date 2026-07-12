import { getDatabase } from './database';
import { getCustomerById } from './customerRepository';
import { getCashSessionById } from './cashRegisterRepository';
import type { CustomerPayment, CreditSale, CreateCustomerPaymentInput } from '../types/customerCredit';
import { randomUUID } from 'expo-crypto';

function generatePaymentFolio(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `AB-${year}${month}${day}-${hours}${minutes}${seconds}`;
}

export async function getCreditSaleById(id: string): Promise<CreditSale | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<CreditSale>('SELECT * FROM credit_sales WHERE id = ?', [id]);
  return result ? mapCreditSale(result) : null;
}

export async function getCreditSaleBySaleId(saleId: string): Promise<CreditSale | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<CreditSale>('SELECT * FROM credit_sales WHERE sale_id = ?', [saleId]);
  return result ? mapCreditSale(result) : null;
}

export async function getCustomerCreditSales(customerId: string): Promise<CreditSale[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<CreditSale>('SELECT * FROM credit_sales WHERE customer_id = ? ORDER BY created_at DESC', [customerId]);
  return results.map(mapCreditSale);
}

export async function getPendingCreditSales(customerId: string): Promise<CreditSale[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<CreditSale>("SELECT * FROM credit_sales WHERE customer_id = ? AND status != 'paid' ORDER BY created_at ASC", [customerId]);
  return results.map(mapCreditSale);
}

export async function getOverdueCreditSales(customerId: string): Promise<CreditSale[]> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const results = await db.getAllAsync<CreditSale>("SELECT * FROM credit_sales WHERE customer_id = ? AND status != 'paid' AND due_date IS NOT NULL AND due_date < ? ORDER BY due_date ASC", [customerId, now]);
  return results.map(mapCreditSale);
}

export async function getCustomerCreditSummary(customerId: string) {
  const db = await getDatabase();
  const rawResults = await db.getAllAsync<any>("SELECT * FROM credit_sales WHERE customer_id = ?", [customerId]);
  const results = rawResults.map(mapCreditSale);
  
  const now = new Date().toISOString();
  let totalCreditSales = 0;
  let originalCreditAmount = 0;
  let totalPaid = 0;
  let totalPending = 0;
  let overdueAmount = 0;
  let overdueSalesCount = 0;

  for (const sale of results) {
    totalCreditSales++;
    originalCreditAmount += sale.originalAmount;
    totalPaid += sale.paidAmount;
    totalPending += sale.pendingAmount;

    if (sale.status !== 'paid' && sale.dueDate && sale.dueDate < now && sale.pendingAmount > 0) {
      overdueAmount += sale.pendingAmount;
      overdueSalesCount++;
    }
  }

  return { totalCreditSales, originalCreditAmount, totalPaid, totalPending, overdueAmount, overdueSalesCount };
}

export async function getAllCustomersCreditSummary() {
  const db = await getDatabase();
  const now = new Date().toISOString();
  
  const query = `
    SELECT 
      c.id as customer_id,
      c.name as customer_name,
      c.phone as customer_phone,
      COUNT(cs.id) as pending_sales_count,
      SUM(cs.pending_amount) as total_pending,
      SUM(CASE WHEN cs.due_date IS NOT NULL AND cs.due_date < ? THEN cs.pending_amount ELSE 0 END) as overdue_amount,
      SUM(CASE WHEN cs.due_date IS NOT NULL AND cs.due_date < ? THEN 1 ELSE 0 END) as overdue_sales_count
    FROM customers c
    JOIN credit_sales cs ON c.id = cs.customer_id
    WHERE cs.status != 'paid'
    GROUP BY c.id
    ORDER BY total_pending DESC
  `;
  
  const results = await db.getAllAsync<any>(query, [now, now]);
  
  return results.map(row => ({
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    pendingSalesCount: row.pending_sales_count,
    totalPending: row.total_pending,
    overdueAmount: row.overdue_amount,
    overdueSalesCount: row.overdue_sales_count
  }));
}

export async function createCustomerPayment(
  input: CreateCustomerPaymentInput,
  cashSessionId?: string | null
): Promise<CustomerPayment> {
  const db = await getDatabase();
  
  if (input.amount <= 0) {
    throw new Error('El monto del abono debe ser mayor a 0');
  }
  if (!['cash', 'card', 'transfer'].includes(input.paymentMethod)) {
    throw new Error('Método de pago no válido');
  }

  const customer = await getCustomerById(input.customerId);
  if (!customer || !customer.isActive) {
    throw new Error('El cliente no existe o está inactivo');
  }

  if (input.paymentMethod === 'cash' && !cashSessionId) {
    throw new Error('Se requiere una caja abierta para pagos en efectivo');
  }

  if (input.paymentMethod === 'cash' && cashSessionId) {
    const session = await getCashSessionById(cashSessionId);
    if (!session || session.status !== 'open') {
      throw new Error('La sesión de caja no está abierta');
    }
  }

  let finalPaymentId = '';

  await db.withExclusiveTransactionAsync(async (tx) => {
    let remainingAmount = input.amount;
    const now = new Date().toISOString();
    const affectedSales: CreditSale[] = [];

    if (input.creditSaleId) {
      // Specific account payment
      const saleResult = await tx.getFirstAsync<any>('SELECT * FROM credit_sales WHERE id = ?', [input.creditSaleId]);
      if (!saleResult) throw new Error('La cuenta de crédito no existe');
      if (saleResult.customer_id !== input.customerId) throw new Error('La cuenta no pertenece a este cliente');
      if (saleResult.pending_amount < remainingAmount) throw new Error('El abono supera el saldo pendiente de la cuenta');
      
      affectedSales.push(mapCreditSale(saleResult));
    } else {
      // General payment, oldest first
      const pendingSales = await tx.getAllAsync<any>("SELECT * FROM credit_sales WHERE customer_id = ? AND status != 'paid' ORDER BY created_at ASC", [input.customerId]);
      const mappedPending = pendingSales.map(mapCreditSale);
      const totalDebt = mappedPending.reduce((sum, s) => sum + s.pendingAmount, 0);
      
      if (remainingAmount > totalDebt) {
        throw new Error('El monto supera el saldo pendiente del cliente');
      }
      
      affectedSales.push(...mappedPending);
    }

    // Process updates
    for (const sale of affectedSales) {
      if (remainingAmount <= 0) break;
      
      const amountToApply = Math.min(remainingAmount, sale.pendingAmount);
      const newPaidAmount = sale.paidAmount + amountToApply;
      const newPendingAmount = sale.pendingAmount - amountToApply;
      
      let newStatus = 'pending';
      if (newPendingAmount <= 0) newStatus = 'paid';
      else if (newPaidAmount > 0) newStatus = 'partial';

      await tx.runAsync(
        'UPDATE credit_sales SET paid_amount = ?, pending_amount = ?, status = ?, updated_at = ? WHERE id = ?',
        [newPaidAmount, newPendingAmount, newStatus, now, sale.id]
      );

      remainingAmount -= amountToApply;
    }

    const paymentId = randomUUID();
    finalPaymentId = paymentId;
    const paymentFolio = generatePaymentFolio();
    const sessionToUse = cashSessionId || null;

    await tx.runAsync(
      `INSERT INTO customer_payments (
        id, folio, customer_id, customer_name, credit_sale_id, amount, payment_method, cash_session_id, user_id, user_name, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentId, paymentFolio, customer.id, customer.name, input.creditSaleId || null,
        input.amount, input.paymentMethod, sessionToUse, input.userId, "Usuario", input.notes || null, now
      ]
    );

    if (input.paymentMethod === 'cash' && sessionToUse) {
      const cashMovementId = randomUUID();
      await tx.runAsync(
        `INSERT INTO cash_movements (
          id, cash_session_id, movement_type, amount, reason, created_at, user_id, user_name, reference_type, reference_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cashMovementId, sessionToUse, 'income', input.amount, 
          `Abono de cliente ${paymentFolio}`, now, input.userId, "Usuario", 'customer_payment', paymentId
        ]
      );

      await tx.runAsync(
        `UPDATE cash_sessions 
         SET expected_cash = expected_cash + ?, total_other_income = total_other_income + ?
         WHERE id = ?`,
        [input.amount, input.amount, sessionToUse]
      );
    }
  });

  const paymentRecord = await db.getFirstAsync<any>('SELECT * FROM customer_payments WHERE id = ?', [finalPaymentId]);
  return mapCustomerPayment(paymentRecord);
}

export async function getCustomerPayments(customerId: string): Promise<CustomerPayment[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>('SELECT * FROM customer_payments WHERE customer_id = ? ORDER BY created_at DESC', [customerId]);
  return results.map(mapCustomerPayment);
}

export async function getCustomerPaymentsByCreditSale(creditSaleId: string): Promise<CustomerPayment[]> {
  const db = await getDatabase();
  const results = await db.getAllAsync<any>('SELECT * FROM customer_payments WHERE credit_sale_id = ? ORDER BY created_at DESC', [creditSaleId]);
  return results.map(mapCustomerPayment);
}

export async function getCustomerAccountStatement(customerId: string) {
  const sales = await getCustomerCreditSales(customerId);
  const payments = await getCustomerPayments(customerId);
  
  const history = [
    ...sales.map(s => ({ ...s, type: 'sale' as const, date: s.createdAt })),
    ...payments.map(p => ({ ...p, type: 'payment' as const, date: p.createdAt }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return history;
}

function mapCreditSale(row: any): CreditSale {
  return {
    id: row.id,
    saleId: row.sale_id,
    saleFolio: row.sale_folio,
    customerId: row.customer_id,
    customerName: row.customer_name,
    originalAmount: row.original_amount,
    paidAmount: row.paid_amount,
    pendingAmount: row.pending_amount,
    status: row.status,
    dueDate: row.due_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapCustomerPayment(row: any): CustomerPayment {
  return {
    id: row.id,
    folio: row.folio,
    customerId: row.customer_id,
    customerName: row.customer_name,
    creditSaleId: row.credit_sale_id,
    amount: row.amount,
    paymentMethod: row.payment_method,
    cashSessionId: row.cash_session_id,
    userId: row.user_id,
    userName: row.user_name,
    notes: row.notes,
    createdAt: row.created_at
  };
}
