import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { getSaleById, getSaleItemsBySaleId } from '../database/salesRepository';
import { getStoreSettings } from '../database/settingsRepository';
import { getReturnsBySaleId } from '../database/saleReturnRepository';
import { getCreditSaleBySaleId } from '../database/customerCreditRepository';
import type { TicketData } from '../types/ticket';
import { formatQuantity } from '../utils/quantity';

export function escapeHtml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function getTicketData(saleId: string): Promise<TicketData> {
  const sale = await getSaleById(saleId);
  if (!sale) {
    throw new Error('Venta no encontrada');
  }

  const items = await getSaleItemsBySaleId(saleId);
  const settings = await getStoreSettings();
  const returns = await getReturnsBySaleId(saleId);
  const creditSale = sale.saleType === 'credit' ? await getCreditSaleBySaleId(saleId) : null;

  const totalReturned = returns.reduce((sum, r) => sum + r.totalRefund, 0);
  const netTotal = sale.total - totalReturned;

  return {
    store: {
      businessName: settings?.businessName || 'Ferretería',
      ownerName: settings?.ownerName || '',
      phone: settings?.phone || '',
      address: settings?.address || '',
      taxId: settings?.taxId || '',
      ticketMessage: settings?.ticketMessage || '',
      currency: settings?.currency || 'MXN',
    },
    sale: {
      id: sale.id,
      folio: sale.folio,
      createdAt: sale.createdAt,
      paymentMethod: sale.paymentMethod,
      amountReceived: sale.amountReceived,
      changeAmount: sale.changeAmount,
      userName: sale.userName || 'Usuario',
      customerName: sale.customerName,
      subtotal: sale.subtotal,
      total: sale.total,
      saleType: sale.saleType,
      creditSale: creditSale ? {
        paidAmount: creditSale.paidAmount,
        pendingAmount: creditSale.pendingAmount,
        dueDate: creditSale.dueDate
      } : undefined
    },
    items: items.map(item => ({
      name: item.productName,
      barcode: item.barcode,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: item.subtotal,
      unitCode: item.unitCode,
    })),
    returns: {
      totalReturned,
      netTotal,
    },
  };
}

export function generateTicketHtml(data: TicketData): string {
  const { store, sale, items, returns } = data;

  const paymentLabels: Record<string, string> = {
    cash: 'Efectivo',
    card: 'Tarjeta',
    transfer: 'Transferencia',
  };

  const formattedDate = new Date(sale.createdAt).toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const currencySymbol = store.currency === 'MXN' || store.currency === 'USD' ? '$' : '';

  let html = `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
          font-size: 14px;
          color: #000;
          margin: 0;
          padding: 20px;
          background: #fff;
          width: 80mm;
          max-width: 100%;
          box-sizing: border-box;
        }
        .header {
          text-align: center;
          margin-bottom: 15px;
        }
        .business-name {
          font-size: 20px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        .store-info {
          font-size: 12px;
          line-height: 1.4;
          margin-bottom: 10px;
        }
        .divider {
          border-bottom: 1px dashed #000;
          margin: 10px 0;
        }
        .sale-info {
          font-size: 13px;
          margin-bottom: 15px;
          line-height: 1.6;
        }
        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 15px;
        }
        .item-row {
          margin-bottom: 8px;
        }
        .item-name {
          font-weight: bold;
          font-size: 13px;
        }
        .item-details {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
        }
        .totals {
          margin-top: 15px;
          font-size: 14px;
        }
        .total-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 5px;
        }
        .total-row.bold {
          font-weight: bold;
          font-size: 16px;
        }
        .payment-info {
          margin-top: 15px;
          font-size: 13px;
        }
        .footer {
          margin-top: 25px;
          text-align: center;
          font-size: 12px;
          line-height: 1.5;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="business-name">${escapeHtml(store.businessName)}</div>
        <div class="store-info">
          ${store.ownerName ? `<div>Propietario: ${escapeHtml(store.ownerName)}</div>` : ''}
          ${store.address ? `<div>${escapeHtml(store.address)}</div>` : ''}
          ${store.phone ? `<div>Tel: ${escapeHtml(store.phone)}</div>` : ''}
          ${store.taxId ? `<div>RFC: ${escapeHtml(store.taxId)}</div>` : ''}
        </div>
      </div>

      <div class="divider"></div>

      <div class="sale-info">
        <div><strong>${sale.saleType === 'credit' ? 'TICKET DE VENTA A CRÉDITO' : 'TICKET DE VENTA'}</strong></div>
        <div>Folio: ${escapeHtml(sale.folio)}</div>
        <div>Fecha: ${formattedDate}</div>
        ${sale.customerName ? `<div>Cliente: ${escapeHtml(sale.customerName)}</div>` : ''}
        <div>Atendió: ${escapeHtml(sale.userName)}</div>
        <div>Método: ${sale.saleType === 'credit' ? 'No aplica' : escapeHtml(paymentLabels[sale.paymentMethod] || sale.paymentMethod)}</div>
      </div>

      <div class="divider"></div>

      <div class="items">
  `;

  for (const item of items) {
    html += `
      <div class="item-row">
        <div class="item-name">${escapeHtml(formatQuantity(item.quantity, item.unitCode))} x ${escapeHtml(item.name)}</div>
        <div class="item-details">
          <span>${currencySymbol}${item.unitPrice.toFixed(2)} c/u</span>
          <span>${currencySymbol}${item.subtotal.toFixed(2)}</span>
        </div>
      </div>
    `;
  }

  html += `
      </div>
      
      <div class="divider"></div>

      <div class="totals">
        <div class="total-row">
          <span>Subtotal:</span>
          <span>${currencySymbol}${sale.subtotal.toFixed(2)}</span>
        </div>
        <div class="total-row bold">
          <span>Total${returns.totalReturned > 0 ? ' Original' : ''}:</span>
          <span>${currencySymbol}${sale.total.toFixed(2)}</span>
        </div>
  `;

  if (returns.totalReturned > 0) {
    html += `
        <div class="total-row" style="color: #d9534f;">
          <span>Devuelto:</span>
          <span>-${currencySymbol}${returns.totalReturned.toFixed(2)}</span>
        </div>
        <div class="total-row bold">
          <span>Total Neto:</span>
          <span>${currencySymbol}${returns.netTotal.toFixed(2)}</span>
        </div>
    `;
  }

  html += `
      </div>
      
      <div class="payment-info">
  `;

  if (sale.saleType === 'credit' && sale.creditSale) {
    html += `
        <div class="total-row">
          <span>Pagado:</span>
          <span>${currencySymbol}${sale.creditSale.paidAmount.toFixed(2)}</span>
        </div>
        <div class="total-row bold">
          <span>Saldo pendiente:</span>
          <span>${currencySymbol}${sale.creditSale.pendingAmount.toFixed(2)}</span>
        </div>
        ${sale.creditSale.dueDate ? `
        <div class="total-row" style="margin-top: 5px; color: #d9534f;">
          <span>Vencimiento:</span>
          <span>${escapeHtml(sale.creditSale.dueDate)}</span>
        </div>` : ''}
    `;
  } else if (sale.paymentMethod === 'cash') {
    html += `
        <div class="total-row">
          <span>Efectivo recibido:</span>
          <span>${currencySymbol}${(sale.amountReceived || 0).toFixed(2)}</span>
        </div>
        <div class="total-row">
          <span>Cambio:</span>
          <span>${currencySymbol}${(sale.changeAmount || 0).toFixed(2)}</span>
        </div>
    `;
  } else {
    html += `
        <div class="total-row">
          <span>Pagado con:</span>
          <span>${escapeHtml(paymentLabels[sale.paymentMethod] || sale.paymentMethod)}</span>
        </div>
    `;
  }

  html += `
      </div>

      <div class="divider"></div>

      <div class="footer">
        ${store.ticketMessage ? `<div>${escapeHtml(store.ticketMessage)}</div>` : ''}
        ${!store.ticketMessage?.toLowerCase().includes('gracias') ? `<div>¡Gracias por su compra!</div>` : ''}
      </div>
    </body>
    </html>
  `;

  return html;
}

export async function generateSaleTicketPdf(saleId: string): Promise<string> {
  const data = await getTicketData(saleId);
  const html = generateTicketHtml(data);
  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function shareSaleTicketPdf(saleId: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (!isAvailable) {
    throw new Error('La función de compartir no está disponible en este dispositivo.');
  }

  const data = await getTicketData(saleId);
  const html = generateTicketHtml(data);
  const { uri } = await Print.printToFileAsync({ html });

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Compartir ticket de venta - ${data.sale.folio}`,
    UTI: 'com.adobe.pdf'
  });
}

export async function printSaleTicket(saleId: string): Promise<void> {
  const data = await getTicketData(saleId);
  const html = generateTicketHtml(data);

  try {
    // Esto invoca el diálogo de impresión nativo del sistema (Android Print Manager o AirPrint).
    // Nota: Las impresoras térmicas Bluetooth que no se integren como servicio de impresión del sistema
    // pueden requerir un SDK específico (esc/pos) que no está incluido en este método.
    await Print.printAsync({ html });
  } catch (err) {
    throw new Error('No fue posible abrir el servicio de impresión.');
  }
}
