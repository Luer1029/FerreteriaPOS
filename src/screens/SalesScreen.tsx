import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useAuth } from '../context/AuthContext';
import { useProducts } from "../context/ProductsContext";
import { useSales } from "../context/SalesContext";
import { useCustomers } from "../context/CustomersContext";
import { useCashRegister } from "../context/CashRegisterContext";
import type { Product } from "../types/product";
import type { CartItem } from "../types/cart";
import type { RootStackParamList } from "../types/navigation";
import { formatQuantity, normalizeQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, "Sales">;

export function SalesScreen({ navigation }: Props) {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const { width } = useWindowDimensions();
  const { products, loading, error, refreshProducts } = useProducts();
  const { cart, selectedCustomer, addToCart, increaseQuantity, decreaseQuantity, setQuantity, removeFromCart, clearCart, selectCustomer } = useSales();
  const { activeCustomers } = useCustomers();
  const { currentSession } = useCashRegister();
  const isWide = width >= 900;
  
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const availableProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return products.filter((product) => product.stock > 0 && (!query || [product.name, product.barcode, product.category].some((value) => value.toLocaleLowerCase("es-MX").includes(query))));
  }, [products, search]);

  const totals = useMemo(() => {
    const totalUnits = cart.reduce((total, item) => total + item.quantity, 0);
    const subtotal = cart.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
    return { differentProducts: cart.length, totalUnits, subtotal, total: subtotal };
  }, [cart]);

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    return activeCustomers.filter(c => 
      !query || 
      c.name.toLowerCase().includes(query) || 
      (c.phone && c.phone.includes(query)) ||
      (c.taxId && c.taxId.toLowerCase().includes(query))
    );
  }, [activeCustomers, customerSearch]);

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
          <View style={styles.headerRow}>
            <Text style={styles.title}>Nueva venta</Text>
            <Pressable 
              style={styles.customerSelector} 
              onPress={() => setShowCustomerModal(true)}
            >
              <Text style={styles.customerSelectorText} numberOfLines={1}>
                {selectedCustomer ? selectedCustomer.name : 'Público general'}
              </Text>
              <Text style={styles.customerSelectorSub}>Tocar para cambiar</Text>
            </Pressable>
          </View>
          <TextInput accessibilityLabel="Buscar productos" onChangeText={setSearch} placeholder="Buscar por nombre, código de barras o categoría" placeholderTextColor="#6B7280" style={styles.searchInput} value={search} />
          <Text style={styles.foundText}>{availableProducts.length} productos encontrados</Text>
          {loading ? (
            <View style={styles.centered}><ActivityIndicator size="large" /></View>
          ) : error ? (
            <View style={styles.centered}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void refreshProducts(); }} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable></View>
          ) : (
            <FlatList style={styles.flexList} contentContainerStyle={styles.listContent} data={availableProducts} ItemSeparatorComponent={() => <View style={styles.separator} />} keyExtractor={(product) => product.id} ListEmptyComponent={<Text style={styles.emptyText}>No hay productos disponibles</Text>} renderItem={({ item }) => <ProductRow product={item} onAdd={() => handleAdd(item)} canAdd={can('register_sales')} />} />
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.cartHeader}><Text style={styles.sectionTitle}>Carrito de venta</Text><Pressable disabled={cart.length === 0} onPress={confirmClearCart} style={styles.clearButton}><Text style={styles.clearText}>Vaciar carrito</Text></Pressable></View>
          <FlatList style={styles.flexList} contentContainerStyle={styles.listContent} data={cart} ItemSeparatorComponent={() => <View style={styles.separator} />} keyExtractor={(item) => item.productId} ListEmptyComponent={<Text style={styles.emptyText}>No hay productos en la venta</Text>} renderItem={({ item }) => <CartRow item={item} onDecrease={() => decreaseQuantity(item.productId)} onIncrease={() => handleIncrease(item)} onRemove={() => removeFromCart(item.productId)} onChangeQuantity={(qty) => setQuantity(item.productId, qty)} />} />

          <View style={styles.summary}>
            <SummaryRow label="Productos diferentes" value={totals.differentProducts.toString()} />
            <SummaryRow label="Total de unidades" value={totals.totalUnits.toString()} />
            <SummaryRow label="Subtotal" value={`$${totals.subtotal.toFixed(2)}`} />
            <SummaryRow emphasized label="Total" value={`$${totals.total.toFixed(2)}`} />
            
            {!currentSession ? (
              <View style={styles.noSessionContainer}>
                <Text style={styles.noSessionText}>Abre la caja para registrar ventas</Text>
                <Pressable onPress={() => navigation.navigate('CashRegister')} style={styles.goToCashButton}>
                  <Text style={styles.goToCashText}>Ir a Caja</Text>
                </Pressable>
              </View>
            ) : can('register_sales') ? (
              <Pressable accessibilityRole="button" onPress={charge} style={styles.chargeButton}><Text style={styles.chargeText}>Cobrar</Text></Pressable>
            ) : null}
          </View>
        </View>
      </View>

      {showCustomerModal && (
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Cliente</Text>
              <Pressable onPress={() => setShowCustomerModal(false)}>
                <Text style={styles.closeModalText}>Cerrar</Text>
              </Pressable>
            </View>
            <TextInput 
              style={styles.modalSearch} 
              placeholder="Buscar cliente..." 
              value={customerSearch}
              onChangeText={setCustomerSearch}
            />
            <FlatList
              data={filteredCustomers}
              keyExtractor={item => item.id}
              style={styles.customerList}
              ListHeaderComponent={
                <Pressable 
                  style={styles.customerRow} 
                  onPress={() => { selectCustomer(null); setShowCustomerModal(false); }}
                >
                  <Text style={styles.customerRowName}>Público general</Text>
                </Pressable>
              }
              renderItem={({ item }) => (
                <Pressable 
                  style={styles.customerRow} 
                  onPress={() => { selectCustomer(item); setShowCustomerModal(false); }}
                >
                  <Text style={styles.customerRowName}>{item.name}</Text>
                  {item.phone ? <Text style={styles.customerRowInfo}>{item.phone}</Text> : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      )}
    </View>
  );
}

function ProductRow({ product, onAdd, canAdd }: { product: Product; onAdd: () => void; canAdd: boolean }) {
  return (
    <View style={styles.card}><View style={styles.cardInformation}><Text style={styles.productName}>{product.name}</Text><Text style={styles.category}>{product.category}</Text><Text style={styles.detail}>Código: {product.barcode}</Text><View style={styles.productValues}><Text style={styles.price}>${product.price.toFixed(2)}</Text><Text style={styles.stock}>Existencia: {formatQuantity(product.stock, product.unitCode)}</Text></View></View>{canAdd && <Pressable accessibilityRole="button" onPress={onAdd} style={styles.addButton}><Text style={styles.addText}>Agregar</Text></Pressable>}</View>
  );
}

function CartRow({ item, onDecrease, onIncrease, onRemove, onChangeQuantity }: { item: any; onDecrease: () => void; onIncrease: () => void; onRemove: () => void; onChangeQuantity: (qty: number) => void }) {
  const [editingQuantity, setEditingQuantity] = useState(item.quantity.toString());
  
  return (
    <View style={styles.cartCard}>
      <Text style={styles.productName}>{item.name}</Text>
      <Text style={styles.detail}>Precio: ${item.unitPrice.toFixed(2)}</Text>
      <Text style={styles.subtotal}>Subtotal: ${(item.unitPrice * item.quantity).toFixed(2)}</Text>
      <View style={styles.quantityRow}>
        <Pressable onPress={onDecrease} style={styles.quantityButton}><Text style={styles.quantityButtonText}>−</Text></Pressable>
        <TextInput
          style={styles.quantityInput}
          keyboardType="decimal-pad"
          value={editingQuantity}
          onChangeText={setEditingQuantity}
          onBlur={() => {
            const parsed = normalizeQuantity(editingQuantity);
            if (parsed > 0) onChangeQuantity(parsed);
            setEditingQuantity(parsed > 0 ? parsed.toString() : item.quantity.toString());
          }}
        />
        <Text style={styles.unitAbbr}>{formatQuantity(1, item.unitCode).replace(/[\d\.\s]/g, '')}</Text>
        <Pressable onPress={onIncrease} style={styles.quantityButton}><Text style={styles.quantityButtonText}>+</Text></Pressable>
        <Pressable onPress={onRemove} style={styles.removeButton}><Text style={styles.removeText}>Eliminar</Text></Pressable>
      </View>
    </View>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerSelector: { backgroundColor: '#F3F4F6', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, maxWidth: 200 },
  customerSelectorText: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  customerSelectorSub: { fontSize: 12, color: '#6B7280' },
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
  quantityInput: { minWidth: 60, minHeight: 44, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 8, backgroundColor: "#FFFFFF", color: "#1F2937", fontSize: 18, fontWeight: "700", textAlign: "center", paddingHorizontal: 8 },
  unitAbbr: { color: "#6B7280", fontSize: 16, fontWeight: "600", marginRight: 6 },
  removeButton: { minHeight: 44, marginLeft: "auto", justifyContent: "center", paddingHorizontal: 10 },
  removeText: { color: "#B91C1C", fontSize: 15, fontWeight: "700" },
  summary: { borderTopWidth: 1, borderTopColor: "#E5E7EB", paddingTop: 16 },
  summaryRow: { marginTop: 7, flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { color: "#4B5563", fontSize: 16 },
  summaryValue: { color: "#1F2937", fontSize: 16, fontWeight: "600" },
  totalText: { color: "#1F2937", fontSize: 21, fontWeight: "700" },
  chargeButton: { minHeight: 60, marginTop: 18, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#15803D" },
  chargeText: { color: "#FFFFFF", fontSize: 20, fontWeight: "700" },
  noSessionContainer: { marginTop: 18, alignItems: "center", gap: 12, backgroundColor: "#FEF2F2", padding: 16, borderRadius: 12 },
  noSessionText: { color: "#B91C1C", fontSize: 17, fontWeight: "600", textAlign: "center" },
  goToCashButton: { minHeight: 48, minWidth: 140, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#B91C1C" },
  goToCashText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  modalContent: { backgroundColor: '#FFFFFF', borderRadius: 12, width: '90%', maxWidth: 500, maxHeight: '80%', padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#111827' },
  closeModalText: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  modalSearch: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12, fontSize: 16, marginBottom: 16 },
  customerList: { flexGrow: 0 },
  customerRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  customerRowName: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  customerRowInfo: { fontSize: 14, color: '#6B7280', marginTop: 4 },
});
