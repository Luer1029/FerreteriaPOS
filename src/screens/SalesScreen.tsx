import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";

import { useProducts } from "../context/ProductsContext";
import { useSales } from "../context/SalesContext";
import type { CartItem } from "../types/cart";
import type { Product } from "../types/product";
import type { RootStackParamList } from "../types/navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Sales">;

export function SalesScreen({ navigation }: Props) {
  const [search, setSearch] = useState("");
  const { width } = useWindowDimensions();
  const { products, loading, error, refreshProducts } = useProducts();
  const { cart, addToCart, increaseQuantity, decreaseQuantity, removeFromCart, clearCart } = useSales();
  const isWide = width >= 900;

  const availableProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return products.filter((product) => product.stock > 0 && (!query || [product.name, product.barcode, product.category].some((value) => value.toLocaleLowerCase("es-MX").includes(query))));
  }, [products, search]);

  const totals = useMemo(() => {
    const totalUnits = cart.reduce((total, item) => total + item.quantity, 0);
    const subtotal = cart.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
    return { differentProducts: cart.length, totalUnits, subtotal, total: subtotal };
  }, [cart]);

  const handleAdd = (product: Product) => {
    if (!addToCart(product)) Alert.alert("No hay suficiente existencia disponible");
  };
  const handleIncrease = (item: CartItem) => {
    if (!increaseQuantity(item.productId)) Alert.alert("No hay suficiente existencia disponible");
  };
  const confirmClearCart = () => {
    if (cart.length === 0) return;
    Alert.alert("Vaciar carrito", "¿Deseas eliminar todos los productos de la venta?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Vaciar", style: "destructive", onPress: clearCart },
    ]);
  };
  const charge = () => {
    if (cart.length === 0) { Alert.alert("No hay productos en la venta"); return; }
    navigation.navigate("Checkout", { items: cart.map((item) => ({ productId: item.productId, quantity: item.quantity })) });
  };

  return (
    <View style={styles.container}>
      <View style={[styles.content, isWide ? styles.contentWide : styles.contentNarrow]}>
        <View style={styles.section}>
          <Text style={styles.title}>Nueva venta</Text>
          <TextInput accessibilityLabel="Buscar productos" onChangeText={setSearch} placeholder="Buscar por nombre, código de barras o categoría" placeholderTextColor="#6B7280" style={styles.searchInput} value={search} />
          <Text style={styles.foundText}>{availableProducts.length} productos encontrados</Text>
          {loading ? (
            <View style={styles.centered}><ActivityIndicator size="large" /></View>
          ) : error ? (
            <View style={styles.centered}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void refreshProducts(); }} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable></View>
          ) : (
            <FlatList style={styles.flexList} contentContainerStyle={styles.listContent} data={availableProducts} ItemSeparatorComponent={() => <View style={styles.separator} />} keyExtractor={(product) => product.id} ListEmptyComponent={<Text style={styles.emptyText}>No hay productos disponibles</Text>} renderItem={({ item }) => <ProductRow product={item} onAdd={() => handleAdd(item)} />} />
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.cartHeader}><Text style={styles.sectionTitle}>Carrito de venta</Text><Pressable disabled={cart.length === 0} onPress={confirmClearCart} style={styles.clearButton}><Text style={styles.clearText}>Vaciar carrito</Text></Pressable></View>
          <FlatList style={styles.flexList} contentContainerStyle={styles.listContent} data={cart} ItemSeparatorComponent={() => <View style={styles.separator} />} keyExtractor={(item) => item.productId} ListEmptyComponent={<Text style={styles.emptyText}>No hay productos en la venta</Text>} renderItem={({ item }) => <CartRow item={item} onDecrease={() => decreaseQuantity(item.productId)} onIncrease={() => handleIncrease(item)} onRemove={() => removeFromCart(item.productId)} />} />

          <View style={styles.summary}>
            <SummaryRow label="Productos diferentes" value={totals.differentProducts.toString()} />
            <SummaryRow label="Total de unidades" value={totals.totalUnits.toString()} />
            <SummaryRow label="Subtotal" value={`$${totals.subtotal.toFixed(2)}`} />
            <SummaryRow emphasized label="Total" value={`$${totals.total.toFixed(2)}`} />
            <Pressable accessibilityRole="button" onPress={charge} style={styles.chargeButton}><Text style={styles.chargeText}>Cobrar</Text></Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

function ProductRow({ product, onAdd }: { product: Product; onAdd: () => void }) {
  return (
    <View style={styles.card}><View style={styles.cardInformation}><Text style={styles.productName}>{product.name}</Text><Text style={styles.category}>{product.category}</Text><Text style={styles.detail}>Código: {product.barcode}</Text><View style={styles.productValues}><Text style={styles.price}>${product.price.toFixed(2)}</Text><Text style={styles.stock}>Existencia: {product.stock}</Text></View></View><Pressable accessibilityRole="button" onPress={onAdd} style={styles.addButton}><Text style={styles.addText}>Agregar</Text></Pressable></View>
  );
}

function CartRow({ item, onDecrease, onIncrease, onRemove }: { item: CartItem; onDecrease: () => void; onIncrease: () => void; onRemove: () => void }) {
  return (
    <View style={styles.cartCard}><Text style={styles.productName}>{item.name}</Text><Text style={styles.detail}>Precio unitario: ${item.unitPrice.toFixed(2)}</Text><Text style={styles.subtotal}>Subtotal: ${(item.unitPrice * item.quantity).toFixed(2)}</Text><View style={styles.quantityRow}><Pressable onPress={onDecrease} style={styles.quantityButton}><Text style={styles.quantityButtonText}>−</Text></Pressable><Text style={styles.quantity}>{item.quantity}</Text><Pressable onPress={onIncrease} style={styles.quantityButton}><Text style={styles.quantityButtonText}>+</Text></Pressable><Pressable onPress={onRemove} style={styles.removeButton}><Text style={styles.removeText}>Eliminar</Text></Pressable></View></View>
  );
}

function SummaryRow({ emphasized = false, label, value }: { emphasized?: boolean; label: string; value: string }) {
  return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, emphasized && styles.totalText]}>{label}</Text><Text style={[styles.summaryValue, emphasized && styles.totalText]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", padding: 24 },
  content: { width: "100%", maxWidth: 1400, flex: 1, alignSelf: "center", gap: 20 },
  contentWide: { flexDirection: "row" },
  contentNarrow: { flexDirection: "column" },
  section: { flex: 1, minHeight: 300, borderRadius: 16, backgroundColor: "#FFFFFF", padding: 22 },
  title: { color: "#1F2937", fontSize: 32, fontWeight: "700" },
  sectionTitle: { color: "#1F2937", fontSize: 25, fontWeight: "700" },
  searchInput: { minHeight: 56, marginTop: 18, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 10, color: "#1F2937", fontSize: 17, paddingHorizontal: 16 },
  foundText: { marginVertical: 12, color: "#6B7280", fontSize: 16 },
  flexList: { flex: 1 },
  listContent: { flexGrow: 1, paddingBottom: 12 },
  separator: { height: 12 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: { color: "#B91C1C", fontSize: 16, textAlign: "center" },
  retryButton: { marginTop: 14, borderRadius: 9, backgroundColor: "#2563EB", paddingHorizontal: 18, paddingVertical: 12 },
  retryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  emptyText: { marginTop: 32, color: "#6B7280", fontSize: 17, textAlign: "center" },
  card: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 12, backgroundColor: "#F9FAFB", padding: 16 },
  cardInformation: { flex: 1 },
  productName: { color: "#1F2937", fontSize: 19, fontWeight: "700" },
  category: { marginTop: 3, color: "#4B5563", fontSize: 15, fontWeight: "600" },
  detail: { marginTop: 6, color: "#6B7280", fontSize: 15 },
  productValues: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 16 },
  price: { color: "#1F2937", fontSize: 17, fontWeight: "700" },
  stock: { color: "#374151", fontSize: 16 },
  addButton: { minWidth: 100, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#2563EB", paddingHorizontal: 14 },
  addText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  cartHeader: { marginBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  clearButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10 },
  clearText: { color: "#B91C1C", fontSize: 15, fontWeight: "700" },
  cartCard: { borderRadius: 12, backgroundColor: "#F9FAFB", padding: 16 },
  subtotal: { marginTop: 7, color: "#1F2937", fontSize: 17, fontWeight: "700" },
  quantityRow: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  quantityButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: "#E5E7EB" },
  quantityButtonText: { color: "#1F2937", fontSize: 24, fontWeight: "700" },
  quantity: { minWidth: 30, color: "#1F2937", fontSize: 18, fontWeight: "700", textAlign: "center" },
  removeButton: { minHeight: 44, marginLeft: "auto", justifyContent: "center", paddingHorizontal: 10 },
  removeText: { color: "#B91C1C", fontSize: 15, fontWeight: "700" },
  summary: { borderTopWidth: 1, borderTopColor: "#E5E7EB", paddingTop: 16 },
  summaryRow: { marginTop: 7, flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { color: "#4B5563", fontSize: 16 },
  summaryValue: { color: "#1F2937", fontSize: 16, fontWeight: "600" },
  totalText: { color: "#1F2937", fontSize: 21, fontWeight: "700" },
  chargeButton: { minHeight: 60, marginTop: 18, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#15803D" },
  chargeText: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
});
