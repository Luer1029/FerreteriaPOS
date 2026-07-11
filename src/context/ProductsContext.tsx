import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  deleteProduct as deleteProductFromDatabase,
  getAllProducts,
  insertProduct,
  updateProduct as updateProductInDatabase,
} from '../database/productRepository';
import type { Product } from '../types/product';

type ProductsContextValue = {
  products: Product[];
  loading: boolean;
  error: string | null;
  addProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  updateProduct: (product: Product) => Promise<void>;
  refreshProducts: () => Promise<void>;
};

const ProductsContext = createContext<ProductsContextValue | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error al acceder a los productos.';
}

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const storedProducts = await getAllProducts();
      setProducts(storedProducts);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  const addProduct = async (product: Product) => {
    try {
      await insertProduct(product);
      setProducts((currentProducts) => [...currentProducts, product]);
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await deleteProductFromDatabase(id);
      setProducts((currentProducts) => currentProducts.filter((product) => product.id !== id));
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const updateProduct = async (updatedProduct: Product) => {
    try {
      await updateProductInDatabase(updatedProduct);
      setProducts((currentProducts) =>
        currentProducts.map((product) =>
          product.id === updatedProduct.id ? updatedProduct : product,
        ),
      );
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  return (
    <ProductsContext.Provider
      value={{ products, loading, error, addProduct, deleteProduct, updateProduct, refreshProducts }}>
      {children}
    </ProductsContext.Provider>
  );
}

export function useProducts() {
  const context = useContext(ProductsContext);

  if (!context) {
    throw new Error('useProducts debe usarse dentro de ProductsProvider.');
  }

  return context;
}
