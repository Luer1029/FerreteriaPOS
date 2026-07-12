import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { usePurchases } from '../context/PurchasesContext';
import { useSuppliers } from '../context/SuppliersContext';
import type { RootStackParamList } from '../types/navigation';
import type { Product } from '../types/product';
import type { PurchaseCartItem } from '../types/purchase';
import type { Supplier } from '../types/supplier';

type Props = NativeStackScreenProps<RootStackParamList, 'Purchases'>;

export function PurchasesScreen({ navigation }: Props) {
  const { can } = useAuth();
  const { width } = useWindowDimensions();
  const isTablet = width >= 900;
  
  const { products, refreshProducts } = useProducts();
  const { suppliers, refreshSuppliers } = useSuppliers();
  const {
    purchaseCart,
    addProductToPurchase,
    updatePurchaseQuantity,
    updatePurchaseUnitCost,
    removePurchaseItem,
  } = usePurchases();

  const [search, setSearch] = useState('');
  const [supplierModalVisible, setSupplierModalVisible] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshProducts();
      void refreshSuppliers();
    }, [refreshProducts, refreshSuppliers])
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-MX');
    if (!query) return products;
    return products.filter((p) =>
      [p.name, p.barcode, p.category].some((val) =>
        val.toLocaleLowerCase('es-MX').includes(query)
      )
    );
  }, [products, search]);

  const summary = useMemo(() => {
    return purchaseCart.reduce(
      (acc, item) => {
        acc.totalUnits += item.quantity;
        acc.total += item.quantity * item.unitCost;
        return acc;
      },
      { uniqueProducts: purchaseCart.length, totalUnits: 0, total: 0 }
    );
  }, [purchaseCart]);

  const handleAddProduct = (product: Product) => {
    addProductToPurchase({
      productId: product.id,
      name: product.name,
      barcode: product.barcode,
      currentCost: product.costPrice,
      unitCost: product.costPrice,
      quantity: 1,
      currentStock: product.stock,
    });
  };

  const navigateToCheckout = () => {
    if (!selectedSupplier) {
      alert('Debes seleccionar un proveedor.');
      return;
    }
    if (purchaseCart.length === 0) {
      alert('El carrito está vacío.');
      return;
    }
    navigation.navigate('PurchaseCheckout', { supplierId: selectedSupplier.id });
  };

  const renderProductItem = ({ item }: { item: Product }) => (
    <View style={styles.productCard}>
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productDetail}>Cód: {item.barcode} | {item.category}</Text>
        <View style={styles.productValues}>
          <Text style={styles.productPrice}>Venta: ${item.price.toFixed(2)}</Text>
          <Text style={styles.productCost}>Costo: ${item.costPrice.toFixed(2)}</Text>
          <Text style={styles.productStock}>Stock: {item.stock}</Text>
        </View>
      </View>
      {can('register_purchases') && (
        <Pressable
          accessibilityRole="button"
          onPress={() => handleAddProduct(item)}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <Text style={styles.addButtonText}>Agregar</Text>
        </Pressable>
      )}
    </View>
  );

  const renderCartItem = ({ item }: { item: PurchaseCartItem }) => (
    <View style={styles.cartItem}>
      <View style={styles.cartItemHeader}>
        <Text style={styles.cartItemName}>{item.name}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => removePurchaseItem(item.productId)}
          style={({ pressed }) => [styles.deleteBtn, pressed && styles.pressed]}
        >
          <Text style={styles.deleteBtnText}>Eliminar</Text>
        </Pressable>
      </View>
      <Text style={styles.cartItemDetail}>Cód: {item.barcode} | Stock act: {item.currentStock}</Text>
      <View style={styles.cartItemControls}>
        <View style={styles.qtyControls}>
          <Pressable
            accessibilityRole="button"
            onPress={() => updatePurchaseQuantity(item.productId, item.quantity - 1)}
            style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
          >
            <Text style={styles.qtyBtnText}>-</Text>
          </Pressable>
          <Text style={styles.qtyValue}>{item.quantity}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => updatePurchaseQuantity(item.productId, item.quantity + 1)}
            style={({ pressed }) => [styles.qtyBtn, pressed && styles.pressed]}
          >
            <Text style={styles.qtyBtnText}>+</Text>
          </Pressable>
        </View>
        <View style={styles.costControl}>
          <Text style={styles.costLabel}>Costo U.: $</Text>
          <TextInput
            style={styles.costInput}
            keyboardType="decimal-pad"
            value={item.unitCost.toString()}
            onChangeText={(val) => {
              const num = parseFloat(val);
              if (!isNaN(num) && num >= 0) {
                updatePurchaseUnitCost(item.productId, num);
              } else if (val === '') {
                updatePurchaseUnitCost(item.productId, 0);
              }
            }}
          />
        </View>
      </View>
      <Text style={styles.cartItemSubtotal}>
        Subtotal: ${(item.quantity * item.unitCost).toFixed(2)}
      </Text>
    </View>
  );

  const content = (
    <>
      <View style={[styles.leftPane, isTablet && styles.leftPaneTablet]}>
        <View style={styles.header}>
          <Text style={styles.title}>Compras</Text>
          {can('view_purchase_history') && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('PurchaseHistory')}
              style={({ pressed }) => [styles.historyBtn, pressed && styles.pressed]}
            >
              <Text style={styles.historyBtnText}>Ver historial de compras</Text>
            </Pressable>
          )}
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar producto por nombre, código o categoría"
          value={search}
          onChangeText={setSearch}
        />
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          renderItem={renderProductItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.emptyText}>No se encontraron productos.</Text>}
        />
      </View>

      <View style={[styles.rightPane, isTablet && styles.rightPaneTablet]}>
        <Text style={styles.sectionTitle}>Proveedor</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSupplierModalVisible(true)}
          style={({ pressed }) => [styles.supplierSelector, pressed && styles.pressed]}
        >
          <Text style={[styles.supplierSelectorText, !selectedSupplier && styles.supplierPlaceholder]}>
            {selectedSupplier ? selectedSupplier.businessName : 'Selecciona un proveedor'}
          </Text>
        </Pressable>

        <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Carrito de compra</Text>
        <FlatList
          data={purchaseCart}
          keyExtractor={(item) => item.productId}
          renderItem={renderCartItem}
          contentContainerStyle={styles.cartContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.emptyText}>El carrito está vacío.</Text>}
        />

        <View style={styles.summaryBox}>
          <Text style={styles.summaryText}>Productos: {summary.uniqueProducts}</Text>
          <Text style={styles.summaryText}>Unidades: {summary.totalUnits}</Text>
          <View style={styles.summaryDivider} />
          <Text style={styles.summaryTotal}>Total: ${summary.total.toFixed(2)}</Text>
          {can('register_purchases') && (
            <Pressable
              accessibilityRole="button"
              onPress={navigateToCheckout}
              style={({ pressed }) => [
                styles.checkoutBtn,
                pressed && styles.pressed,
                (purchaseCart.length === 0 || !selectedSupplier) && styles.disabledBtn
              ]}
            >
              <Text style={styles.checkoutBtnText}>Registrar compra</Text>
            </Pressable>
          )}
        </View>
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      {isTablet ? <View style={styles.tabletRow}>{content}</View> : content}

      <Modal visible={supplierModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar proveedor</Text>
              <Pressable onPress={() => setSupplierModalVisible(false)}>
                <Text style={styles.modalClose}>Cerrar</Text>
              </Pressable>
            </View>
            <FlatList
              data={suppliers}
              keyExtractor={(s) => s.id}
              contentContainerStyle={{ padding: 20 }}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.modalItem}
                  onPress={() => {
                    setSelectedSupplier(item);
                    setSupplierModalVisible(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{item.businessName}</Text>
                </Pressable>
              )}
              ListEmptyComponent={
                <View style={styles.modalEmpty}>
                  <Text style={styles.modalEmptyText}>No hay proveedores registrados.</Text>
                  <Pressable
                    style={styles.newSupplierBtn}
                    onPress={() => {
                      setSupplierModalVisible(false);
                      navigation.navigate('AddSupplier');
                    }}
                  >
                    <Text style={styles.newSupplierBtnText}>Registrar proveedor</Text>
                  </Pressable>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  tabletRow: { flex: 1, flexDirection: 'row' },
  leftPane: { flex: 1, padding: 20 },
  leftPaneTablet: { flex: 3, borderRightWidth: 1, borderColor: '#D1D5DB' },
  rightPane: { flex: 1, padding: 20, backgroundColor: '#FFFFFF' },
  rightPaneTablet: { flex: 2 },
  
  header: { marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937' },
  historyBtn: { paddingVertical: 8, paddingHorizontal: 16, backgroundColor: '#EFF6FF', borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE' },
  historyBtnText: { color: '#2563EB', fontWeight: '600', fontSize: 16 },
  searchInput: { minHeight: 50, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, backgroundColor: '#FFFFFF', paddingHorizontal: 16, fontSize: 16, marginBottom: 16 },
  listContent: { paddingBottom: 20 },
  
  productCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, marginBottom: 12, elevation: 1 },
  productInfo: { flex: 1 },
  productName: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  productDetail: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  productValues: { flexDirection: 'row', gap: 12, marginTop: 8 },
  productPrice: { fontSize: 14, color: '#374151', fontWeight: '600' },
  productCost: { fontSize: 14, color: '#047857', fontWeight: '600' },
  productStock: { fontSize: 14, color: '#374151' },
  
  addButton: { backgroundColor: '#2563EB', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  addButtonText: { color: '#FFFFFF', fontWeight: '600' },
  
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginBottom: 12 },
  supplierSelector: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 16, backgroundColor: '#F9FAFB' },
  supplierSelectorText: { fontSize: 16, color: '#1F2937' },
  supplierPlaceholder: { color: '#6B7280' },
  
  cartContent: { paddingBottom: 20 },
  cartItem: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 16, marginBottom: 12 },
  cartItemHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  cartItemName: { fontSize: 16, fontWeight: '700', color: '#1F2937', flex: 1 },
  deleteBtn: { padding: 4 },
  deleteBtnText: { color: '#B91C1C', fontWeight: '600', fontSize: 14 },
  cartItemDetail: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  
  cartItemControls: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 18, fontWeight: '700', color: '#374151' },
  qtyValue: { fontSize: 16, fontWeight: '600', minWidth: 20, textAlign: 'center' },
  
  costControl: { flexDirection: 'row', alignItems: 'center' },
  costLabel: { fontSize: 14, color: '#374151', fontWeight: '600' },
  costInput: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 6, width: 80, height: 36, paddingHorizontal: 8, fontSize: 14, backgroundColor: '#FFFFFF', marginLeft: 4 },
  
  cartItemSubtotal: { marginTop: 12, fontSize: 16, fontWeight: '700', color: '#1F2937', textAlign: 'right' },
  
  summaryBox: { borderTopWidth: 1, borderColor: '#E5E7EB', paddingTop: 16, marginTop: 'auto' },
  summaryText: { fontSize: 16, color: '#4B5563', marginBottom: 4 },
  summaryDivider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 8 },
  summaryTotal: { fontSize: 24, fontWeight: '700', color: '#1F2937', marginBottom: 16 },
  checkoutBtn: { backgroundColor: '#059669', borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  checkoutBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  
  disabledBtn: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  emptyText: { color: '#6B7280', fontSize: 16, textAlign: 'center', marginTop: 32 },
  
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: { maxHeight: '70%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderColor: '#E5E7EB' },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  modalClose: { fontSize: 16, color: '#2563EB', fontWeight: '600' },
  modalItem: { paddingVertical: 16, borderBottomWidth: 1, borderColor: '#F3F4F6' },
  modalItemText: { fontSize: 18, color: '#1F2937' },
  modalEmpty: { alignItems: 'center', paddingTop: 40 },
  modalEmptyText: { fontSize: 16, color: '#6B7280', marginBottom: 16 },
  newSupplierBtn: { backgroundColor: '#2563EB', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  newSupplierBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
});
