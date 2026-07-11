import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useProducts } from '../context/ProductsContext';
import { useSales } from '../context/SalesContext';
import { createSale } from '../database/salesRepository';
import type { PaymentMethod } from '../types/sale';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, "Checkout">;
const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia" };

export function CheckoutScreen({ navigation, route }: Props) {
  const { cart, clearCart } = useSales();
  const { refreshProducts } = useProducts();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [amountReceived, setAmountReceived] = useState("");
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
    if (paymentMethod === "cash" && (!amountReceived.trim() || !Number.isFinite(received) || received < totals.total)) { setError("El monto recibido debe ser igual o mayor al total."); return; }

    setSaving(true);
    try {
      const sale = await createSale({ items: route.params.items, paymentMethod, amountReceived: paymentMethod === "cash" ? received : undefined });
      await refreshProducts();
      const totalChanged = Math.abs(sale.total - totals.total) > 0.001;
      const lines = [
        `Folio: ${sale.folio}`,
        `Total: $${sale.total.toFixed(2)}`,
        `Método de pago: ${PAYMENT_LABELS[sale.paymentMethod]}`,
      ];
      if (sale.paymentMethod === "cash") lines.push(`Cambio: $${(sale.changeAmount ?? 0).toFixed(2)}`);
      if (totalChanged) lines.push("El total final cambió porque se usaron los precios actuales registrados en SQLite.");
      Alert.alert("Venta registrada correctamente", lines.join("\n"), [
        { text: "Aceptar", onPress: () => { clearCart(); navigation.goBack(); } },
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
          <Text style={styles.sectionTitle}>Productos</Text>
          {checkoutItems.map((item) => (
            <View key={item.productId} style={styles.itemRow}><View style={styles.itemInfo}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.detail}>{item.quantity} × ${item.unitPrice.toFixed(2)}</Text></View><Text style={styles.itemSubtotal}>${(item.quantity * item.unitPrice).toFixed(2)}</Text></View>
          ))}
          <View style={styles.summary}><SummaryRow label="Total de unidades" value={totals.units.toString()} /><SummaryRow label="Subtotal" value={`$${totals.subtotal.toFixed(2)}`} /><SummaryRow emphasized label="Total" value={`$${totals.total.toFixed(2)}`} /></View>

          <Text style={styles.sectionTitle}>Método de pago</Text>
          <View style={styles.paymentSelector}><PaymentButton active={paymentMethod === "cash"} label="Efectivo" onPress={() => setPaymentMethod("cash")} /><PaymentButton active={paymentMethod === "card"} label="Tarjeta" onPress={() => setPaymentMethod("card")} /><PaymentButton active={paymentMethod === "transfer"} label="Transferencia" onPress={() => setPaymentMethod("transfer")} /></View>
          {paymentMethod === "cash" && (
            <View><Text style={styles.label}>Monto recibido</Text><TextInput accessibilityLabel="Monto recibido" keyboardType="decimal-pad" onChangeText={(value) => { setAmountReceived(value); setError(null); }} placeholder="0.00" placeholderTextColor="#6B7280" style={styles.input} value={amountReceived} /><Text style={styles.change}>Cambio: ${calculatedChange.toFixed(2)}</Text></View>
          )}
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.actions}><Pressable disabled={saving} onPress={confirmSale} style={[styles.confirmButton, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.confirmText}>Confirmar venta</Text>}</Pressable><Pressable disabled={saving} onPress={() => navigation.goBack()} style={styles.cancelButton}><Text style={styles.cancelText}>Cancelar</Text></Pressable></View>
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
  sectionTitle: { marginTop: 26, marginBottom: 12, color: "#374151", fontSize: 20, fontWeight: "700" },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 20, borderBottomWidth: 1, borderBottomColor: "#E5E7EB", paddingVertical: 12 },
  itemInfo: { flex: 1 }, itemName: { color: "#1F2937", fontSize: 18, fontWeight: "700" }, detail: { marginTop: 4, color: "#6B7280", fontSize: 15 }, itemSubtotal: { color: "#1F2937", fontSize: 17, fontWeight: "700" },
  summary: { marginTop: 16, borderRadius: 12, backgroundColor: "#F9FAFB", padding: 18 }, summaryRow: { marginTop: 7, flexDirection: "row", justifyContent: "space-between" }, summaryLabel: { color: "#4B5563", fontSize: 17 }, summaryValue: { color: "#1F2937", fontSize: 17, fontWeight: "600" }, totalText: { fontSize: 22, fontWeight: "700" },
  paymentSelector: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, paymentButton: { minHeight: 52, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 10, paddingHorizontal: 22 }, paymentActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" }, paymentText: { color: "#374151", fontSize: 17, fontWeight: "600" }, paymentTextActive: { color: "#FFFFFF" },
  label: { marginTop: 22, marginBottom: 8, color: "#374151", fontSize: 17, fontWeight: "600" }, input: { minHeight: 58, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 10, color: "#1F2937", fontSize: 18, paddingHorizontal: 16 }, change: { marginTop: 10, color: "#15803D", fontSize: 19, fontWeight: "700" }, error: { marginTop: 20, color: "#B91C1C", fontSize: 16 },
  actions: { marginTop: 28, flexDirection: "row", gap: 16 }, confirmButton: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#15803D" }, confirmText: { color: "#FFFFFF", fontSize: 19, fontWeight: "700" }, cancelButton: { flex: 1, minHeight: 60, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#6B7280", borderRadius: 12 }, cancelText: { color: "#374151", fontSize: 18, fontWeight: "600" }, disabled: { opacity: 0.5 },
});
