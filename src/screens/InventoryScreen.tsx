import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { useSettings } from '../context/SettingsContext';
import type { RootStackParamList } from '../types/navigation';
import type { Product } from '../types/product';
import { formatQuantity } from '../utils/quantity';
type Props = NativeStackScreenProps<RootStackParamList, 'Inventory'>;

type InventoryFilter = 'all' | 'low' | 'out';

export function InventoryScreen({ navigation }: Props) {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<InventoryFilter>("all");
  const { width } = useWindowDimensions();
  const { products, loading, error, refreshProducts } = useProducts();
  const { settings } = useSettings();
  const isWideTablet = width >= 900;
  const lowStockLimit = settings.lowStockLimit;

  const statistics = useMemo(() => {
    return {
      totalProducts: products.length,
      totalUnits: products.reduce((total, product) => total + product.stock, 0),
      lowStock: products.filter((product) => product.stock >= 1 && product.stock <= lowStockLimit).length,
      outOfStock: products.filter((product) => product.stock === 0).length,
    };
  }, [products, lowStockLimit]);

  const searchedProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    if (!query) return products;

    return products.filter((product) =>
      [product.name, product.barcode, product.category].some((value) =>
        value.toLocaleLowerCase("es-MX").includes(query),
      ),
    );
  }, [products, search]);

  const filteredProducts = useMemo(() => {
    if (filter === "low") {
      return searchedProducts.filter((product) => product.stock >= 1 && product.stock <= lowStockLimit);
    }
    if (filter === "out") {
      return searchedProducts.filter((product) => product.stock === 0);
    }
    return searchedProducts;
  }, [filter, searchedProducts, lowStockLimit]);

  const sortedProducts = useMemo(() => {
    return [...filteredProducts].sort((first, second) =>
      getStockPriority(first.stock, lowStockLimit) - getStockPriority(second.stock, lowStockLimit),
    );
  }, [filteredProducts, lowStockLimit]);

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusMessage}>Cargando inventario...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => { void refreshProducts(); }}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={sortedProducts}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(product) => product.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.emptyMessage}>
            {products.length === 0 ? "No hay productos registrados" : "No se encontraron resultados"}
          </Text>
        }
        ListHeaderComponent={
          <View>
            <View style={styles.headerRow}><Text style={styles.title}>Inventario</Text><Pressable accessibilityRole="button" onPress={() => navigation.navigate("InventoryHistory")} style={styles.historyButton}><Text style={styles.historyButtonText}>Ver historial</Text></Pressable></View>

            <View style={styles.statisticsGrid}>
              <StatisticCard label="Productos registrados" value={statistics.totalProducts} wide={isWideTablet} />
              <StatisticCard label="Unidades disponibles" value={statistics.totalUnits} wide={isWideTablet} />
              <StatisticCard label="Productos con stock bajo" value={statistics.lowStock} wide={isWideTablet} />
              <StatisticCard label="Productos agotados" value={statistics.outOfStock} wide={isWideTablet} />
            </View>

            <TextInput
              accessibilityLabel="Buscar en inventario"
              onChangeText={setSearch}
              placeholder="Buscar por nombre, código de barras o categoría"
              placeholderTextColor="#6B7280"
              style={styles.searchInput}
              value={search}
            />

            <View style={styles.filters}>
              <FilterButton active={filter === "all"} label="Todos" onPress={() => setFilter("all")} />
              <FilterButton active={filter === "low"} label="Stock bajo" onPress={() => setFilter("low")} />
              <FilterButton active={filter === "out"} label="Agotados" onPress={() => setFilter("out")} />
            </View>
          </View>
        }
        renderItem={({ item }) => <InventoryRow lowStockLimit={lowStockLimit} product={item} onAdjust={() => navigation.navigate("AdjustStock", { productId: item.id })} canAdjust={can('adjust_inventory')} />}
        showsVerticalScrollIndicator={false}
        style={styles.list}
      />
    </View>
  );
}

function getStockPriority(stock: number, lowStockLimit: number) {
  if (stock === 0) return 0;
  if (stock >= 1 && stock <= lowStockLimit) return 1;
  return 2;
}

function getStockStatus(stock: number, lowStockLimit: number) {
  if (stock === 0) return "Agotado";
  if (stock >= 1 && stock <= lowStockLimit) return "Stock bajo";
  return "Disponible";
}

function StatisticCard({ label, value, wide }: { label: string; value: number; wide: boolean }) {
  return (
    <View style={[styles.statisticCard, wide ? styles.statisticCardWide : styles.statisticCardNarrow]}>
      <Text style={styles.statisticValue}>{value}</Text>
      <Text style={styles.statisticLabel}>{label}</Text>
    </View>
  );
}

function FilterButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterButton,
        active && styles.filterButtonActive,
        pressed && styles.buttonPressed,
      ]}>
      <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>{label}</Text>
    </Pressable>
  );
}

function InventoryRow({ lowStockLimit, product, onAdjust, canAdjust }: { lowStockLimit: number; product: Product; onAdjust: () => void; canAdjust: boolean }) {
  const status = getStockStatus(product.stock, lowStockLimit);
  return (
    <View style={styles.productCard}>
      <View style={styles.productInformation}>
        <Text style={styles.productName}>{product.name}</Text>
        <Text style={styles.category}>{product.category}</Text>
        <Text style={styles.detail}>Código: {product.barcode}</Text>
        <View style={styles.stockRow}>
          <Text style={styles.stock}>Existencia actual: {formatQuantity(product.stock, product.unitCode)}</Text>
          <Text style={[
            styles.inventoryStatus,
            status === "Disponible" && styles.availableStatus,
            status === "Stock bajo" && styles.lowStatus,
            status === "Agotado" && styles.outStatus,
          ]}>
            {status}
          </Text>
        </View>
      </View>
      {canAdjust && (
        <Pressable
          accessibilityRole="button"
          onPress={onAdjust}
          style={({ pressed }) => [styles.adjustButton, pressed && styles.buttonPressed]}>
          <Text style={styles.adjustButtonText}>Ajustar existencia</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", paddingHorizontal: 32 },
  list: { width: "100%", maxWidth: 1100, alignSelf: "center" },
  listContent: { paddingVertical: 32, paddingBottom: 48 },
  title: { color: "#1F2937", fontSize: 36, fontWeight: "700" },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 20 },
  historyButton: { minHeight: 52, justifyContent: "center", borderRadius: 10, backgroundColor: "#2563EB", paddingHorizontal: 20 },
  historyButtonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  statisticsGrid: { marginTop: 24, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 16 },
  statisticCard: { minHeight: 120, justifyContent: "center", borderRadius: 16, backgroundColor: "#FFFFFF", padding: 20, elevation: 2, shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 5 },
  statisticCardWide: { width: "23.5%" },
  statisticCardNarrow: { width: "48%" },
  statisticValue: { color: "#1F2937", fontSize: 32, fontWeight: "700" },
  statisticLabel: { marginTop: 6, color: "#6B7280", fontSize: 16 },
  searchInput: { minHeight: 58, marginTop: 24, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, backgroundColor: "#FFFFFF", color: "#1F2937", fontSize: 18, paddingHorizontal: 18 },
  filters: { marginTop: 18, marginBottom: 24, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  filterButton: { minHeight: 50, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 10, backgroundColor: "#FFFFFF", paddingHorizontal: 22 },
  filterButtonActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" },
  filterButtonText: { color: "#374151", fontSize: 17, fontWeight: "600" },
  filterButtonTextActive: { color: "#FFFFFF" },
  separator: { height: 16 },
  productCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 24, borderRadius: 16, backgroundColor: "#FFFFFF", padding: 24, elevation: 2, shadowColor: "#000000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 5 },
  productInformation: { flex: 1 },
  productName: { color: "#1F2937", fontSize: 22, fontWeight: "700" },
  category: { marginTop: 4, color: "#4B5563", fontSize: 17, fontWeight: "600" },
  detail: { marginTop: 10, color: "#6B7280", fontSize: 16 },
  stockRow: { marginTop: 14, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 18 },
  stock: { color: "#374151", fontSize: 17, fontWeight: "600" },
  inventoryStatus: { fontSize: 16, fontWeight: "700" },
  availableStatus: { color: "#15803D" },
  lowStatus: { color: "#B45309" },
  outStatus: { color: "#B91C1C" },
  adjustButton: { minWidth: 180, minHeight: 52, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#2563EB", borderRadius: 10, backgroundColor: "#FFFFFF", paddingHorizontal: 18 },
  adjustButtonText: { color: "#2563EB", fontSize: 16, fontWeight: "700" },
  buttonPressed: { opacity: 0.7 },
  emptyMessage: { marginTop: 40, color: "#6B7280", fontSize: 18, textAlign: "center" },
  statusContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 },
  statusMessage: { marginTop: 16, color: "#4B5563", fontSize: 18 },
  errorMessage: { color: "#B91C1C", fontSize: 18, textAlign: "center" },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#2563EB", paddingHorizontal: 20 },
  retryButtonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
});
