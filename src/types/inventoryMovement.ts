export type InventoryMovementType = 'entry' | 'exit' | 'adjustment';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  type: InventoryMovementType;
  quantity: number; // Puede ser decimal
  previousStock: number; // Puede ser decimal
  newStock: number; // Puede ser decimal
  reason: string;
  createdAt: string;
  userId?: string | null;
  userName?: string | null;
}
