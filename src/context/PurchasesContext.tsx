import { createContext, useContext, useState, type ReactNode, useCallback } from 'react';

import type { PurchaseCartItem } from '../types/purchase';

type PurchasesContextValue = {
  purchaseCart: PurchaseCartItem[];
  addProductToPurchase: (product: PurchaseCartItem) => void;
  updatePurchaseQuantity: (productId: string, newQuantity: number) => void;
  updatePurchaseUnitCost: (productId: string, newUnitCost: number) => void;
  removePurchaseItem: (productId: string) => void;
  clearPurchaseCart: () => void;
};

const PurchasesContext = createContext<PurchasesContextValue | undefined>(undefined);

export function PurchasesProvider({ children }: { children: ReactNode }) {
  const [purchaseCart, setPurchaseCart] = useState<PurchaseCartItem[]>([]);

  const addProductToPurchase = useCallback((product: PurchaseCartItem) => {
    setPurchaseCart((current) => {
      const existing = current.find((item) => item.productId === product.productId);
      if (existing) {
        return current.map((item) =>
          item.productId === product.productId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...current, product];
    });
  }, []);

  const updatePurchaseQuantity = useCallback((productId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    setPurchaseCart((current) =>
      current.map((item) =>
        item.productId === productId ? { ...item, quantity: newQuantity } : item
      )
    );
  }, []);

  const updatePurchaseUnitCost = useCallback((productId: string, newUnitCost: number) => {
    if (newUnitCost < 0) return;
    setPurchaseCart((current) =>
      current.map((item) =>
        item.productId === productId ? { ...item, unitCost: newUnitCost } : item
      )
    );
  }, []);

  const removePurchaseItem = useCallback((productId: string) => {
    setPurchaseCart((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const clearPurchaseCart = useCallback(() => {
    setPurchaseCart([]);
  }, []);

  return (
    <PurchasesContext.Provider
      value={{
        purchaseCart,
        addProductToPurchase,
        updatePurchaseQuantity,
        updatePurchaseUnitCost,
        removePurchaseItem,
        clearPurchaseCart,
      }}
    >
      {children}
    </PurchasesContext.Provider>
  );
}

export function usePurchases() {
  const context = useContext(PurchasesContext);
  if (!context) {
    throw new Error('usePurchases debe usarse dentro de PurchasesProvider.');
  }
  return context;
}
