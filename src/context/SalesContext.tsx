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
    if (existing && existing.quantity >= product.stock) return false;
    if (existing) {
      setCurrentCart(cartRef.current.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + 1, availableStock: product.stock } : item));
    } else {
      setCurrentCart([...cartRef.current, { productId: product.id, name: product.name, barcode: product.barcode, unitPrice: product.price, quantity: 1, availableStock: product.stock }]);
    }
    return true;
  };

  const increaseQuantity = (productId: string) => {
    const item = cartRef.current.find((current) => current.productId === productId);
    if (!item || item.quantity >= item.availableStock) return false;
    setCurrentCart(cartRef.current.map((currentItem) => currentItem.productId === productId ? { ...currentItem, quantity: currentItem.quantity + 1 } : currentItem));
    return true;
  };

  const decreaseQuantity = (productId: string) => {
    setCurrentCart(cartRef.current.flatMap((item) => item.productId !== productId ? [item] : item.quantity <= 1 ? [] : [{ ...item, quantity: item.quantity - 1 }]));
  };
  const removeFromCart = (productId: string) => setCurrentCart(cartRef.current.filter((item) => item.productId !== productId));
  const clearCart = () => {
    setCurrentCart([]);
    setSelectedCustomer(null);
  };

  return <SalesContext.Provider value={{ cart, selectedCustomer, addToCart, increaseQuantity, decreaseQuantity, removeFromCart, clearCart, selectCustomer }}>{children}</SalesContext.Provider>;
}

export function useSales() {
  const context = useContext(SalesContext);
  if (!context) throw new Error("useSales debe usarse dentro de SalesProvider.");
  return context;
}
