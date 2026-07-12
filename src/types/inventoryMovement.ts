export type InventoryMovementType = 'entry' | 'exit' | 'adjustment';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  type: InventoryMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  createdAt: string;
  userId?: string | null;
  userName?: string | null;
}
