import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { useSettings } from '../context/SettingsContext';
import type { RootStackParamList } from '../types/navigation';
import type { Product } from '../types/product';
import { formatQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, 'Products'>;

export function ProductsScreen({ navigation }: Props) {
  const { can } = useAuth();
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { settings } = useSettings();
  const lowStockLimit = settings.lowStockLimit;
  const { deleteProduct, error, loading, products, refreshProducts } = useProducts();
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-MX');
    if (!query) return products;
    return products.filter((product) =>
      [product.name, product.barcode, product.category].some((value) =>
        value.toLocaleLowerCase('es-MX').includes(query),
      ),
    );
  }, [products, search]);

  const handleDelete = async (product: Product) => {
    if (deletingId) return;
    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : "No fue posible eliminar el producto.";
      Alert.alert("Error al eliminar", message);
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (product: Product) => {
    if (deletingId) return;
    Alert.alert("Eliminar producto", "¿Deseas eliminar " + product.name + "?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: () => { void handleDelete(product); } },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusText}>Cargando productos...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={() => { void refreshProducts(); }}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Productos</Text>
          {can('manage_products') && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('AddProduct')}
              style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}>
              <Text style={styles.addButtonText}>Agregar producto</Text>
            </Pressable>
          )}
        </View>
        <TextInput
          accessibilityLabel="Buscar productos"
          onChangeText={setSearch}
          placeholder="Buscar por nombre, código de barras o categoría"
          placeholderTextColor="#6B7280"
          style={styles.searchInput}
          value={search}
        />
        <FlatList
          contentContainerStyle={styles.listContent}
          data={filteredProducts}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyExtractor={(product) => product.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {products.length === 0 ? 'No hay productos registrados' : 'No se encontraron productos.'}
            </Text>
          }
          renderItem={({ item }) => (
            <ProductRow
              lowStockLimit={lowStockLimit}
              product={item}
              onDelete={() => confirmDelete(item)}
              onEdit={() => navigation.navigate('EditProduct', { productId: item.id })}
              deleting={deletingId === item.id}
              canManage={can('manage_products')}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}

function ProductRow({ lowStockLimit, product, onDelete, onEdit, deleting, canManage }: { lowStockLimit: number; product: Product; onDelete: () => void; onEdit: () => void; deleting: boolean; canManage: boolean }) {
  const profit = product.price - product.costPrice;
  const margin = product.price > 0 ? (profit / product.price) * 100 : 0;

  function renderCost() {
    if (product.costPrice === 0) return <Text style={styles.costMissing}>Costo no registrado</Text>;
    return <Text style={styles.detail}>Costo: ${product.costPrice.toFixed(2)}</Text>;
  }

  function renderMargin() {
    if (product.costPrice === 0) return null;
    if (profit < 0) return <Text style={styles.marginNegative}>Precio menor al costo</Text>;
    if (profit === 0) return <Text style={styles.marginZero}>Sin margen</Text>;
    return (
      <Text style={styles.marginPositive}>
        Ganancia: ${profit.toFixed(2)} ({margin.toFixed(2)}%)
      </Text>
    );
  }

  return (
    <View style={styles.productCard}>
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{product.name}</Text>
        <Text style={styles.category}>{product.category}</Text>
        <Text style={styles.detail}>Código: {product.barcode}</Text>
        {renderCost()}
        <View style={styles.valuesRow}>
          <Text style={styles.price}>Venta: ${product.price.toFixed(2)}</Text>
          <Text style={styles.stock}>Existencia: {formatQuantity(product.stock, product.unitCode)}</Text>
          {product.stock >= 1 && product.stock <= lowStockLimit && <Text style={styles.lowStock}>Stock bajo</Text>}
        </View>
        {renderMargin()}
      </View>
      {canManage && (
        <View style={styles.actions}>
          <ActionButton label="Editar" onPress={onEdit} />
          <ActionButton destructive disabled={deleting} label={deleting ? "Eliminando..." : "Eliminar"} onPress={onDelete} />
        </View>
      )}
    </View>
  );
}

type ActionButtonProps = { destructive?: boolean; disabled?: boolean; label: string; onPress: () => void };

function ActionButton({ destructive = false, disabled = false, label, onPress }: ActionButtonProps) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.actionButton, destructive && styles.deleteButton, pressed && styles.buttonPressed, disabled && styles.disabledButton]}>
      <Text style={[styles.actionButtonText, destructive && styles.deleteButtonText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3', padding: 32 },
  content: { width: '100%', maxWidth: 1100, flex: 1, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24 },
  title: { color: '#1F2937', fontSize: 36, fontWeight: '700' },
  addButton: { minHeight: 56, justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 24 },
  addButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  buttonPressed: { opacity: 0.75 },
  searchInput: { minHeight: 58, marginTop: 24, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#1F2937', fontSize: 18, paddingHorizontal: 18 },
  listContent: { paddingVertical: 24, paddingBottom: 40 },
  separator: { height: 16 },
  productCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 24, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  productInfo: { flex: 1 },
  productName: { color: '#1F2937', fontSize: 22, fontWeight: '700' },
  category: { marginTop: 4, color: '#4B5563', fontSize: 17, fontWeight: '600' },
  detail: { marginTop: 10, color: '#6B7280', fontSize: 16 },
  costMissing: { marginTop: 10, color: '#9CA3AF', fontSize: 16, fontStyle: 'italic' },
  valuesRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 20 },
  price: { color: '#1F2937', fontSize: 19, fontWeight: '700' },
  stock: { color: '#374151', fontSize: 17 },
  lowStock: { color: '#B91C1C', fontSize: 16, fontWeight: '700' },
  marginPositive: { marginTop: 8, color: '#047857', fontSize: 16, fontWeight: '600' },
  marginNegative: { marginTop: 8, color: '#B91C1C', fontSize: 16, fontWeight: '600' },
  marginZero: { marginTop: 8, color: '#D97706', fontSize: 16, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { minWidth: 100, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2563EB', borderRadius: 10, paddingHorizontal: 16 },
  actionButtonText: { color: '#2563EB', fontSize: 16, fontWeight: '600' },
  deleteButton: { borderColor: '#B91C1C' },
  deleteButtonText: { color: '#B91C1C' },
  emptyText: { marginTop: 40, color: '#6B7280', fontSize: 18, textAlign: 'center' },
  statusContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 16, color: '#4B5563', fontSize: 18 },
  errorMessage: { color: '#B91C1C', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  retryButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  disabledButton: { opacity: 0.5 },
});

