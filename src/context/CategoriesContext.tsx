import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  countProductsByCategory,
  deleteCategory as deleteCategoryFromDatabase,
  getAllCategories,
  insertCategory,
  seedDefaultCategories,
  updateCategory as updateCategoryInDatabase,
} from '../database/categoryRepository';
import type { Category } from '../types/category';

type CategoriesContextValue = {
  categories: Category[];
  loading: boolean;
  error: string | null;
  refreshCategories: () => Promise<void>;
  addCategory: (category: Category) => Promise<void>;
  updateCategory: (category: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
};

const CategoriesContext = createContext<CategoriesContextValue | undefined>(undefined);

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocurrió un error al acceder a las categorías.';
}

export function CategoriesProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await seedDefaultCategories();
      const stored = await getAllCategories();
      setCategories(stored);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCategories();
  }, [refreshCategories]);

  const addCategory = async (category: Category) => {
    try {
      await insertCategory(category);
      setCategories((current) => [...current, category].sort((a, b) =>
        a.name.localeCompare(b.name, 'es-MX', { sensitivity: 'base' }),
      ));
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const updateCategory = async (updatedCategory: Category) => {
    try {
      await updateCategoryInDatabase(updatedCategory);
      setCategories((current) =>
        current
          .map((cat) => (cat.id === updatedCategory.id ? { ...updatedCategory, name: updatedCategory.name.trim(), description: updatedCategory.description.trim() } : cat))
          .sort((a, b) => a.name.localeCompare(b.name, 'es-MX', { sensitivity: 'base' })),
      );
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      const category = categories.find((cat) => cat.id === id);
      if (category) {
        const count = await countProductsByCategory(category.name);
        if (count > 0) {
          throw new Error('No se puede eliminar la categoría porque tiene productos asociados.');
        }
      }
      await deleteCategoryFromDatabase(id);
      setCategories((current) => current.filter((cat) => cat.id !== id));
      setError(null);
    } catch (operationError) {
      setError(getErrorMessage(operationError));
      throw operationError;
    }
  };

  return (
    <CategoriesContext.Provider
      value={{ categories, loading, error, refreshCategories, addCategory, updateCategory, deleteCategory }}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories() {
  const context = useContext(CategoriesContext);

  if (!context) {
    throw new Error('useCategories debe usarse dentro de CategoriesProvider.');
  }

  return context;
}
