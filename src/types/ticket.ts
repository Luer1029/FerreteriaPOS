export interface TicketStoreInfo {
  businessName: string;
  ownerName: string;
  phone: string;
  address: string;
  taxId: string;
  ticketMessage: string;
  currency: string;
}

export interface TicketSaleInfo {
  id: string;
  folio: string;
  createdAt: string;
  paymentMethod: string;
  amountReceived: number | null;
  changeAmount: number | null;
  userName: string;
  customerName: string | null;
  subtotal: number;
  total: number;
  saleType?: 'cash' | 'credit';
  creditSale?: {
    paidAmount: number;
    pendingAmount: number;
    dueDate: string | null;
  };
}

export interface TicketSaleItem {
  name: string;
  barcode: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  unitCode?: any;
}

export interface TicketReturnSummary {
  totalReturned: number;
  netTotal: number;
}

export interface TicketData {
  store: TicketStoreInfo;
  sale: TicketSaleInfo;
  items: TicketSaleItem[];
  returns: TicketReturnSummary;
}
