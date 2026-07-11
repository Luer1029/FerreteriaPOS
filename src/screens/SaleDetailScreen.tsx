import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { getSaleById, getSaleItemsBySaleId } from '../database/salesRepository';
import type { PaymentMethod, Sale, SaleItem } from '../types/sale';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, "SaleDetail">;
const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia" };

export function SaleDetailScreen({ route }: Props) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [loadedSale, loadedItems] = await Promise.all([getSaleById(route.params.saleId), getSaleItemsBySaleId(route.params.saleId)]);
      setSale(loadedSale); setItems(loadedItems);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "No fue posible cargar el detalle de la venta.");
    } finally { setLoading(false); }
  }, [route.params.saleId]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);
  const totals = useMemo(() => ({ differentProducts: items.length, units: items.reduce((sum, item) => sum + item.quantity, 0), subtotal: items.reduce((sum, item) => sum + item.subtotal, 0) }), [items]);

  if (loading) return <StatusView loading message="Cargando detalle..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadDetail(); }} />;
  if (!sale) return <StatusView message="Venta no encontrada" onRetry={() => { void loadDetail(); }} />;

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={items}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.emptyText}>No hay productos registrados en esta venta</Text>}
        ListHeaderComponent={<SaleHeader sale={sale} />}
        ListFooterComponent={<View style={styles.footer}><SummaryRow label="Productos diferentes" value={totals.differentProducts.toString()} /><SummaryRow label="Total de unidades" value={totals.units.toString()} /><SummaryRow label="Subtotal" value={`$${totals.subtotal.toFixed(2)}`} /><SummaryRow emphasized label="Total" value={`$${sale.total.toFixed(2)}`} /></View>}
        renderItem={({ item }) => <View style={styles.itemCard}><View style={styles.itemInfo}><Text style={styles.itemName}>{item.productName}</Text><Text style={styles.detail}>Código: {item.barcode}</Text><Text style={styles.detail}>Precio unitario: ${item.unitPrice.toFixed(2)}</Text></View><View style={styles.itemValues}><Text style={styles.quantity}>Cantidad: {item.quantity}</Text><Text style={styles.itemSubtotal}>${item.subtotal.toFixed(2)}</Text></View></View>}
        style={styles.list}
      />
    </View>
  );
}

function SaleHeader({ sale }: { sale: Sale }) {
  const date = new Date(sale.createdAt);
  const formatted = `${date.toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })} ${date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
  return <View style={styles.header}><Text style={styles.title}>{sale.folio}</Text><Text style={styles.headerDetail}>{formatted}</Text><Text style={styles.headerDetail}>Método de pago: {PAYMENT_LABELS[sale.paymentMethod]}</Text><View style={styles.headerTotals}><SummaryRow label="Subtotal" value={`$${sale.subtotal.toFixed(2)}`} /><SummaryRow emphasized label="Total" value={`$${sale.total.toFixed(2)}`} />{sale.paymentMethod === "cash" && <><SummaryRow label="Monto recibido" value={`$${(sale.amountReceived ?? 0).toFixed(2)}`} /><SummaryRow label="Cambio" value={`$${(sale.changeAmount ?? 0).toFixed(2)}`} /></>}</View><Text style={styles.productsTitle}>Productos vendidos</Text></View>;
}
function SummaryRow({ emphasized = false, label, value }: { emphasized?: boolean; label: string; value: string }) { return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, emphasized && styles.emphasized]}>{label}</Text><Text style={[styles.summaryValue, emphasized && styles.emphasized]}>{value}</Text></View>; }
function StatusView({ loading = false, message, onRetry }: { loading?: boolean; message: string; onRetry?: () => void }) { return <View style={styles.status}>{loading && <ActivityIndicator size="large" />}<Text style={styles.statusText}>{message}</Text>{onRetry && <Pressable onPress={onRetry} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable>}</View>; }

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", paddingHorizontal: 32 }, list: { width: "100%", maxWidth: 1000, alignSelf: "center" }, listContent: { paddingVertical: 32, paddingBottom: 48 }, header: { borderRadius: 16, backgroundColor: "#FFFFFF", padding: 26, marginBottom: 20 }, title: { color: "#1F2937", fontSize: 32, fontWeight: "700" }, headerDetail: { marginTop: 8, color: "#4B5563", fontSize: 17 }, headerTotals: { marginTop: 18, borderRadius: 12, backgroundColor: "#F9FAFB", padding: 18 }, productsTitle: { marginTop: 24, color: "#1F2937", fontSize: 22, fontWeight: "700" },
  separator: { height: 14 }, itemCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 24, borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 }, itemInfo: { flex: 1 }, itemName: { color: "#1F2937", fontSize: 20, fontWeight: "700" }, detail: { marginTop: 6, color: "#6B7280", fontSize: 16 }, itemValues: { alignItems: "flex-end", gap: 8 }, quantity: { color: "#374151", fontSize: 16, fontWeight: "600" }, itemSubtotal: { color: "#15803D", fontSize: 20, fontWeight: "700" },
  footer: { marginTop: 20, borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 }, summaryRow: { marginTop: 8, flexDirection: "row", justifyContent: "space-between", gap: 20 }, summaryLabel: { color: "#4B5563", fontSize: 17 }, summaryValue: { color: "#1F2937", fontSize: 17, fontWeight: "600" }, emphasized: { fontSize: 22, fontWeight: "700" }, emptyText: { marginTop: 30, color: "#6B7280", fontSize: 18, textAlign: "center" },
  status: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 }, statusText: { marginTop: 14, color: "#4B5563", fontSize: 18, textAlign: "center" }, retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#2563EB" }, retryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});
