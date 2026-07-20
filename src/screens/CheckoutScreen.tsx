import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useProducts } from '../context/ProductsContext';
import { useSales } from '../context/SalesContext';
import { useAuth } from '../context/AuthContext';
import { useCashRegister } from '../context/CashRegisterContext';
import { createSale } from '../database/salesRepository';
import { shareSaleTicketPdf } from '../services/ticketService';
import type { PaymentMethod } from '../types/sale';
import type { RootStackParamList } from '../types/navigation';
import { formatQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, "Checkout">;
const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia" };

export function CheckoutScreen({ navigation, route }: Props) {
  const { cart, selectedCustomer, clearCart } = useSales();
  const { currentSession, refreshCurrentSession } = useCashRegister();
  const { refreshProducts } = useProducts();
  const { currentUser } = useAuth();
  
  const [saleType, setSaleType] = useState<'cash' | 'credit'>('cash');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [creditNotes, setCreditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkoutItems = useMemo(() => route.params.items.flatMap((requested) => {
    const item = cart.find((current) => current.productId === requested.productId);
    return item ? [{ ...item, quantity: requested.quantity }] : [];
  }), [cart, route.params.items]);
  const totals = useMemo(() => {
    const units = checkoutItems.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = checkoutItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    return { units, subtotal, total: subtotal };
  }, [checkoutItems]);
  const received = Number(amountReceived.replace(",", "."));
  const calculatedChange = paymentMethod === "cash" && Number.isFinite(received) ? Math.max(received - totals.total, 0) : 0;

  const confirmSale = async () => {
    if (saving) return;
    setError(null);
    if (route.params.items.length === 0 || checkoutItems.length !== route.params.items.length) { setError("El carrito ya no está disponible. Regresa y vuelve a intentarlo."); return; }
    
    if (saleType === 'cash') {
      if (paymentMethod === "cash" && (!amountReceived.trim() || !Number.isFinite(received) || received < totals.total)) { setError("El monto recibido debe ser igual o mayor al total."); return; }
    } else {
      if (!selectedCustomer) { setError("Debes seleccionar un cliente para registrar una venta a crédito."); return; }
    }

    setSaving(true);
    try {
      const sale = await createSale({ 
        items: route.params.items, 
        saleType,
        paymentMethod, 
        amountReceived: saleType === 'cash' && paymentMethod === "cash" ? received : undefined,
        userId: currentUser?.id,
        userName: currentUser?.name,
        customerId: selectedCustomer?.id,
        dueDate: dueDate.trim() || null,
        creditNotes: creditNotes.trim() || undefined
      });
      await refreshProducts();
      await refreshCurrentSession();
      const totalChanged = Math.abs(sale.total - totals.total) > 0.001;
      let alertTitle = "Venta registrada correctamente";
      let alertLines = [
        `Folio: ${sale.folio}`,
        `Cliente: ${sale.customerName || 'Público general'}`
      ];
      
      if (saleType === 'credit') {
        alertTitle = "Venta a crédito registrada correctamente";
        alertLines.push(`Saldo pendiente: $${sale.total.toFixed(2)}`);
      } else {
        alertLines.push(`Total: $${sale.total.toFixed(2)}`);
        alertLines.push(`Método de pago: ${PAYMENT_LABELS[sale.paymentMethod]}`);
        if (sale.paymentMethod === "cash") alertLines.push(`Cambio: $${(sale.changeAmount ?? 0).toFixed(2)}`);
      }
      
      if (totalChanged) alertLines.push("El total final cambió porque se usaron los precios actuales registrados en SQLite.");
      
      const handleShare = async () => {
        clearCart();
        try {
          await shareSaleTicketPdf(sale.id);
        } catch (err) {
          Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible compartir el ticket.');
        }
        navigation.goBack();
      };

      Alert.alert(alertTitle, alertLines.join("\n"), [
        { text: "Cerrar", style: 'cancel', onPress: () => { clearCart(); navigation.goBack(); } },
        { text: "Compartir ticket", onPress: () => { void handleShare(); } },
        { text: "Ver ticket", onPress: () => { clearCart(); navigation.navigate('TicketPreview', { saleId: sale.id }); } },
      ], { cancelable: false });
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "No fue posible registrar la venta.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={80} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Confirmar venta</Text>
          
          <View style={styles.customerInfo}>
            <Text style={styles.customerInfoLabel}>Cliente:</Text>
            <Text style={styles.customerInfoValue}>{selectedCustomer ? selectedCustomer.name : 'Público general'}</Text>
          </View>

          <Text style={styles.sectionTitle}>Productos</Text>
          {checkoutItems.map((item) => (
            <View key={item.productId} style={styles.itemRow}><View style={styles.itemInfo}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.detail}>{formatQuantity(item.quantity, item.unitCode)} × ${item.unitPrice.toFixed(2)}</Text></View><Text style={styles.itemSubtotal}>${(item.quantity * item.unitPrice).toFixed(2)}</Text></View>
          ))}
          <View style={styles.summary}><SummaryRow label="Total de unidades" value={totals.units.toString()} /><SummaryRow label="Subtotal" value={`$${totals.subtotal.toFixed(2)}`} /><SummaryRow emphasized label="Total" value={`$${totals.total.toFixed(2)}`} /></View>

          <Text style={styles.sectionTitle}>Tipo de venta</Text>
          <View style={styles.paymentSelector}>
            <PaymentButton active={saleType === "cash"} label="Venta pagada" onPress={() => setSaleType("cash")} />
            <PaymentButton active={saleType === "credit"} label="Venta a crédito" onPress={() => setSaleType("credit")} />
          </View>

          {saleType === 'cash' ? (
            <>
              <Text style={styles.sectionTitle}>Método de pago</Text>
              <View style={styles.paymentSelector}><PaymentButton active={paymentMethod === "cash"} label="Efectivo" onPress={() => setPaymentMethod("cash")} /><PaymentButton active={paymentMethod === "card"} label="Tarjeta" onPress={() => setPaymentMethod("card")} /><PaymentButton active={paymentMethod === "transfer"} label="Transferencia" onPress={() => setPaymentMethod("transfer")} /></View>
              {paymentMethod === "cash" && (
                <View><Text style={styles.label}>Monto recibido</Text><TextInput accessibilityLabel="Monto recibido" keyboardType="decimal-pad" onChangeText={(value) => { setAmountReceived(value); setError(null); }} placeholder="0.00" placeholderTextColor="#6B7280" style={styles.input} value={amountReceived} /><Text style={styles.change}>Cambio: ${calculatedChange.toFixed(2)}</Text></View>
              )}
            </>
          ) : (
            <>
              <Text style={styles.label}>Fecha de vencimiento (Opcional)</Text>
              <TextInput placeholder="YYYY-MM-DD" placeholderTextColor="#9CA3AF" style={styles.input} value={dueDate} onChangeText={setDueDate} />
              <Text style={styles.label}>Notas del crédito</Text>
              <TextInput placeholder="Añadir notas..." placeholderTextColor="#9CA3AF" style={[styles.input, { minHeight: 80 }]} value={creditNotes} onChangeText={setCreditNotes} multiline />
              <View style={[styles.customerInfo, { marginTop: 24, backgroundColor: '#FEF3C7' }]}>
                <Text style={[styles.customerInfoValue, { color: '#92400E' }]}>La venta se registrará con saldo pendiente de ${totals.total.toFixed(2)} para el cliente seleccionado.</Text>
              </View>
              {!selectedCustomer && (
                <View style={[styles.customerInfo, { marginTop: 12, backgroundColor: '#FEE2E2' }]}>
                  <Text style={[styles.customerInfoValue, { color: '#B91C1C' }]}>Debes seleccionar un cliente para registrar una venta a crédito.</Text>
                </View>
              )}
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}
          
          {saleType === 'cash' && !currentSession ? (
            <View style={styles.noSessionContainer}>
              <Text style={styles.noSessionText}>Abre la caja para registrar ventas de contado</Text>
              <Pressable onPress={() => navigation.navigate('CashRegister')} style={styles.goToCashButton}>
                <Text style={styles.goToCashText}>Ir a Caja</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}><Pressable disabled={saving || (saleType === 'credit' && !selectedCustomer)} onPress={confirmSale} style={[styles.confirmButton, (saving || (saleType === 'credit' && !selectedCustomer)) && styles.disabled]}><Text style={styles.confirmText}>{saving ? 'Registrando...' : 'Confirmar venta'}</Text></Pressable><Pressable disabled={saving} onPress={() => navigation.goBack()} style={styles.cancelButton}><Text style={styles.cancelText}>Cancelar</Text></Pressable></View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PaymentButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.paymentButton, active && styles.paymentActive]}><Text style={[styles.paymentText, active && styles.paymentTextActive]}>{label}</Text></Pressable>;
}
function SummaryRow({ emphasized = false, label, value }: { emphasized?: boolean; label: string; value: string }) {
  return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, emphasized && styles.totalText]}>{label}</Text><Text style={[styles.summaryValue, emphasized && styles.totalText]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3" },
  scrollContent: { flexGrow: 1, justifyContent: "center", padding: 32 },
  card: { width: "100%", maxWidth: 900, alignSelf: "center", borderRadius: 18, backgroundColor: "#FFFFFF", padding: 32 },
  title: { color: "#1F2937", fontSize: 34, fontWeight: "700" },
  customerInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, backgroundColor: '#F9FAFB', padding: 12, borderRadius: 8 },
  customerInfoLabel: { fontSize: 16, color: '#6B7280', fontWeight: '500' },
  customerInfoValue: { fontSize: 16, color: '#1F2937', fontWeight: '700' },
  sectionTitle: { marginTop: 26, marginBottom: 12, color: "#374151", fontSize: 20, fontWeight: "700" },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 20, borderBottomWidth: 1, borderBottomColor: "#E5E7EB", paddingVertical: 12 },
  itemInfo: { flex: 1 }, itemName: { color: "#1F2937", fontSize: 18, fontWeight: "700" }, detail: { marginTop: 4, color: "#6B7280", fontSize: 15 }, itemSubtotal: { color: "#1F2937", fontSize: 17, fontWeight: "700" },
  summary: { marginTop: 16, borderRadius: 12, backgroundColor: "#F9FAFB", padding: 18 }, summaryRow: { marginTop: 7, flexDirection: "row", justifyContent: "space-between" }, summaryLabel: { color: "#4B5563", fontSize: 17 }, summaryValue: { color: "#1F2937", fontSize: 17, fontWeight: "600" }, totalText: { fontSize: 22, fontWeight: "700" },
  paymentSelector: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, paymentButton: { minHeight: 52, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 10, paddingHorizontal: 22 }, paymentActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" }, paymentText: { color: "#374151", fontSize: 17, fontWeight: "600" }, paymentTextActive: { color: "#FFFFFF" },
  label: { marginTop: 22, marginBottom: 8, color: "#374151", fontSize: 17, fontWeight: "600" }, input: { minHeight: 58, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 10, color: "#1F2937", fontSize: 18, paddingHorizontal: 16 }, change: { marginTop: 10, color: "#15803D", fontSize: 19, fontWeight: "700" }, error: { marginTop: 20, color: "#B91C1C", fontSize: 16 },
  actions: { marginTop: 28, flexDirection: "row", gap: 16 }, confirmButton: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#15803D" }, confirmText: { color: "#FFFFFF", fontSize: 19, fontWeight: "700" }, cancelButton: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#6B7280", borderRadius: 12 }, cancelText: { color: "#374151", fontSize: 18, fontWeight: "600" }, disabled: { opacity: 0.5 },
  noSessionContainer: { marginTop: 28, alignItems: "center", gap: 12, backgroundColor: "#FEF2F2", padding: 16, borderRadius: 12 },
  noSessionText: { color: "#B91C1C", fontSize: 17, fontWeight: "600", textAlign: "center" },
  goToCashButton: { minHeight: 48, minWidth: 140, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#B91C1C" },
  goToCashText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});
