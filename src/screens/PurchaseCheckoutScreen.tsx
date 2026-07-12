import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { usePurchases } from '../context/PurchasesContext';
import { useSuppliers } from '../context/SuppliersContext';
import { createPurchase } from '../database/purchaseRepository';
import type { RootStackParamList } from '../types/navigation';
import type { PurchasePaymentStatus } from '../types/purchase';

type Props = NativeStackScreenProps<RootStackParamList, 'PurchaseCheckout'>;

export function PurchaseCheckoutScreen({ navigation, route }: Props) {
  const { supplierId } = route.params;
  const { purchaseCart, clearPurchaseCart } = usePurchases();
  const { suppliers } = useSuppliers();
  const { refreshProducts } = useProducts();
  const { currentUser } = useAuth();

  const supplier = suppliers.find((s) => s.id === supplierId);

  const [paymentStatus, setPaymentStatus] = useState<PurchasePaymentStatus>('paid');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => {
    return purchaseCart.reduce(
      (acc, item) => {
        acc.totalUnits += item.quantity;
        acc.subtotal += item.quantity * item.unitCost;
        return acc;
      },
      { totalUnits: 0, subtotal: 0 }
    );
  }, [purchaseCart]);

  if (!supplier) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Proveedor no encontrado.</Text>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Volver</Text>
        </Pressable>
      </View>
    );
  }

  const handleConfirm = async () => {
    if (saving) return;

    if (purchaseCart.length === 0) {
      Alert.alert('Error', 'El carrito de compra está vacío.');
      return;
    }

    setSaving(true);
    try {
      const items = purchaseCart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitCost: item.unitCost,
      }));

      const purchase = await createPurchase({
        supplierId: supplier.id,
        items,
        paymentStatus,
        notes: notes.trim(),
        userId: currentUser?.id,
        userName: currentUser?.name
      });

      await refreshProducts();
      clearPurchaseCart();

      Alert.alert(
        'Compra registrada correctamente',
        `Folio: ${purchase.folio}\nProveedor: ${purchase.supplierName}\nTotal: $${purchase.total.toFixed(2)}`,
        [{ text: 'Aceptar', onPress: () => navigation.navigate('Dashboard') }]
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error al registrar la compra.';
      Alert.alert('Error al registrar', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.title}>Confirmar compra</Text>
          
          <View style={styles.section}>
            <Text style={styles.label}>Proveedor</Text>
            <Text style={styles.value}>{supplier.businessName}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Estado de pago</Text>
            <View style={styles.statusRow}>
              <Pressable
                style={[styles.statusBtn, paymentStatus === 'paid' && styles.statusBtnActive]}
                onPress={() => setPaymentStatus('paid')}
              >
                <Text style={[styles.statusBtnText, paymentStatus === 'paid' && styles.statusBtnTextActive]}>
                  Pagada
                </Text>
              </Pressable>
              <Pressable
                style={[styles.statusBtn, paymentStatus === 'pending' && styles.statusBtnActive]}
                onPress={() => setPaymentStatus('pending')}
              >
                <Text style={[styles.statusBtnText, paymentStatus === 'pending' && styles.statusBtnTextActive]}>
                  Pendiente
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Notas</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              numberOfLines={3}
              placeholder="Opcional: Detalles de la compra, factura, etc."
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Productos ({purchaseCart.length})</Text>
            {purchaseCart.map((item) => (
              <View key={item.productId} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemDetail}>
                    {item.quantity} x ${item.unitCost.toFixed(2)}
                  </Text>
                </View>
                <Text style={styles.itemSubtotal}>
                  ${(item.quantity * item.unitCost).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.summarySection}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>${summary.subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabelTotal}>Total</Text>
              <Text style={styles.summaryValueTotal}>${summary.subtotal.toFixed(2)}</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={handleConfirm}
              disabled={saving}
              style={({ pressed }) => [styles.confirmBtn, pressed && styles.pressed, saving && styles.disabledBtn]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Confirmar compra</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.goBack()}
              disabled={saving}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </Pressable>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scrollContent: { padding: 32, alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 32, width: '100%', maxWidth: 700, elevation: 2 },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937', marginBottom: 24 },
  
  section: { marginBottom: 24 },
  label: { fontSize: 16, fontWeight: '700', color: '#4B5563', marginBottom: 8 },
  value: { fontSize: 20, color: '#1F2937' },
  
  statusRow: { flexDirection: 'row', gap: 16 },
  statusBtn: { flex: 1, paddingVertical: 14, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, alignItems: 'center' },
  statusBtnActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  statusBtnText: { fontSize: 16, color: '#4B5563', fontWeight: '600' },
  statusBtnTextActive: { color: '#2563EB' },
  
  notesInput: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 16, fontSize: 16, backgroundColor: '#FFFFFF', textAlignVertical: 'top', minHeight: 100 },
  
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderColor: '#F3F4F6' },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  itemDetail: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  itemSubtotal: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  
  summarySection: { borderTopWidth: 2, borderColor: '#E5E7EB', paddingTop: 20, marginBottom: 32 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  summaryLabel: { fontSize: 18, color: '#4B5563' },
  summaryValue: { fontSize: 18, color: '#1F2937', fontWeight: '600' },
  summaryLabelTotal: { fontSize: 24, fontWeight: '700', color: '#1F2937' },
  summaryValueTotal: { fontSize: 24, fontWeight: '700', color: '#059669' },
  
  actions: { gap: 16 },
  confirmBtn: { backgroundColor: '#059669', paddingVertical: 18, borderRadius: 12, alignItems: 'center' },
  confirmBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  cancelBtn: { borderWidth: 1, borderColor: '#D1D5DB', paddingVertical: 18, borderRadius: 12, alignItems: 'center' },
  cancelBtnText: { color: '#374151', fontSize: 18, fontWeight: '600' },
  
  pressed: { opacity: 0.75 },
  disabledBtn: { opacity: 0.5 },
  
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#EEF0F3' },
  errorText: { fontSize: 18, color: '#B91C1C', marginBottom: 20 },
  backBtn: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  backBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
});
