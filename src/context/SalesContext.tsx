import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import type { CartItem } from '../types/cart';
import type { Product } from '../types/product';
import type { Customer } from '../types/customer';

type SalesContextValue = {
  cart: CartItem[];
  selectedCustomer: Customer | null;
  addToCart: (product: Product) => boolean;
  increaseQuantity: (productId: string) => boolean;
  decreaseQuantity: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => boolean;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  selectCustomer: (customer: Customer | null) => void;
};

const SalesContext = createContext<SalesContextValue | undefined>(undefined);

export function SalesProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const cartRef = useRef<CartItem[]>([]);
  const setCurrentCart = (nextCart: CartItem[]) => { cartRef.current = nextCart; setCart(nextCart); };

  const selectCustomer = (customer: Customer | null) => setSelectedCustomer(customer);

  const addToCart = (product: Product) => {
    const existing = cartRef.current.find((item) => item.productId === product.id);
    const minQty = product.minimumSaleQuantity ?? 1;
    const step = product.quantityStep ?? 1;

    if (existing) {
      if (existing.quantity + step > product.stock) return false;
      setCurrentCart(cartRef.current.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + step, availableStock: product.stock } : item));
    } else {
      if (minQty > product.stock) return false;
      setCurrentCart([...cartRef.current, { 
        productId: product.id, 
        name: product.name, 
        barcode: product.barcode, 
        unitPrice: product.price, 
        quantity: minSaleQty(product), 
        availableStock: product.stock,
        unitCode: product.unitCode || 'piece',
        minimumSaleQuantity: product.minimumSaleQuantity ?? 1,
        quantityStep: product.quantityStep ?? 1
      }]);
    }
    return true;
  };
  
  function minSaleQty(product: Product) {
    return product.minimumSaleQuantity ?? 1;
  }

  const increaseQuantity = (productId: string) => {
    const item = cartRef.current.find((current) => current.productId === productId);
    if (!item || item.quantity + item.quantityStep > item.availableStock) return false;
    setCurrentCart(cartRef.current.map((currentItem) => currentItem.productId === productId ? { ...currentItem, quantity: currentItem.quantity + currentItem.quantityStep } : currentItem));
    return true;
  };

  const decreaseQuantity = (productId: string) => {
    setCurrentCart(cartRef.current.flatMap((item) => item.productId !== productId ? [item] : item.quantity - item.quantityStep < item.minimumSaleQuantity ? [] : [{ ...item, quantity: item.quantity - item.quantityStep }]));
  };

  const setQuantity = (productId: string, quantity: number) => {
    const item = cartRef.current.find((current) => current.productId === productId);
    if (!item || quantity > item.availableStock || quantity < item.minimumSaleQuantity) return false;
    setCurrentCart(cartRef.current.map((currentItem) => currentItem.productId === productId ? { ...currentItem, quantity } : currentItem));
    return true;
  };

  const removeFromCart = (productId: string) => setCurrentCart(cartRef.current.filter((item) => item.productId !== productId));
  const clearCart = () => {
    setCurrentCart([]);
    setSelectedCustomer(null);
  };

  return <SalesContext.Provider value={{ cart, selectedCustomer, addToCart, increaseQuantity, decreaseQuantity, setQuantity, removeFromCart, clearCart, selectCustomer }}>{children}</SalesContext.Provider>;
}

export function useSales() {
  const context = useContext(SalesContext);
  if (!context) throw new Error("useSales debe usarse dentro de SalesProvider.");
  return context;
}
