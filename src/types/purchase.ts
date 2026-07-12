export type PurchasePaymentStatus = 'paid' | 'pending';

export interface Purchase {
  id: string;
  folio: string;
  supplierId: string;
  supplierName: string;
  subtotal: number;
  total: number;
  paymentStatus: PurchasePaymentStatus;
  notes: string;
  createdAt: string;
  userId: string | null;
  userName: string | null;
}

export interface PurchaseItem {
  id: string;
  purchaseId: string;
  productId: string;
  productName: string;
  barcode: string;
  unitCost: number;
  quantity: number;
  subtotal: number;
  previousStock: number;
  newStock: number;
}

export interface PurchaseCartItem {
  productId: string;
  name: string;
  barcode: string;
  currentCost: number;
  unitCost: number;
  quantity: number;
  currentStock: number;
}

export interface CreatePurchaseInput {
  supplierId: string;
  items: {
    productId: string;
    quantity: number;
    unitCost: number;
  }[];
  paymentStatus: PurchasePaymentStatus;
  notes?: string;
  userId?: string;
  userName?: string;
}
