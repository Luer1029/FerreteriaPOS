import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { getSaleById, getSaleItemsBySaleId } from '../database/salesRepository';
import { getReturnableItemsForSale, getReturnsBySaleId } from '../database/saleReturnRepository';
import { getCreditSaleBySaleId } from '../database/customerCreditRepository';
import { printSaleTicket, shareSaleTicketPdf } from '../services/ticketService';
import type { SaleReturn } from '../types/saleReturn';
import { useAuth } from '../context/AuthContext';
import type { PaymentMethod, Sale, SaleItem } from '../types/sale';
import type { CreditSale } from '../types/customerCredit';
import type { RootStackParamList } from '../types/navigation';
import { formatQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, "SaleDetail">;
const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia" };

export function SaleDetailScreen({ route, navigation }: Props) {
  const { can } = useAuth();
  const [sale, setSale] = useState<Sale | null>(null);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [returns, setReturns] = useState<SaleReturn[]>([]);
  const [creditSale, setCreditSale] = useState<CreditSale | null>(null);
  const [hasReturnableItems, setHasReturnableItems] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ticketActionInProgress, setTicketActionInProgress] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [loadedSale, loadedItems, loadedReturns, returnableItems, loadedCreditSale] = await Promise.all([
        getSaleById(route.params.saleId),
        getSaleItemsBySaleId(route.params.saleId),
        getReturnsBySaleId(route.params.saleId),
        getReturnableItemsForSale(route.params.saleId),
        getCreditSaleBySaleId(route.params.saleId)
      ]);
      setSale(loadedSale);
      setItems(loadedItems);
      setReturns(loadedReturns);
      setHasReturnableItems(returnableItems.some(item => item.availableQuantity > 0));
      setCreditSale(loadedCreditSale);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "No fue posible cargar el detalle de la venta.");
    } finally { setLoading(false); }
  }, [route.params.saleId]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);

  const handlePrintTicket = async () => {
    if (!sale || ticketActionInProgress) return;
    setTicketActionInProgress(true);
    try {
      await printSaleTicket(sale.id);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible abrir el servicio de impresión.');
    } finally {
      setTicketActionInProgress(false);
    }
  };

  const handleShareTicket = async () => {
    if (!sale || ticketActionInProgress) return;
    setTicketActionInProgress(true);
    try {
      await shareSaleTicketPdf(sale.id);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible compartir el archivo.');
    } finally {
      setTicketActionInProgress(false);
    }
  };

  const totals = useMemo(() => {
    const diffProducts = items.length;
    const units = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const totalCost = items.reduce((sum, item) => sum + item.totalCost, 0);
    const totalProfit = items.reduce((sum, item) => sum + item.profit, 0);
    return { differentProducts: diffProducts, units, subtotal, totalCost, totalProfit };
  }, [items]);

  if (loading) return <StatusView loading message="Cargando detalle..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadDetail(); }} />;
  if (!sale) return <StatusView message="Venta no encontrada" onRetry={() => { void loadDetail(); }} />;

  const totalRefunded = returns.reduce((sum, r) => sum + r.totalRefund, 0);
  const totalReturnable = sale.total - totalRefunded;

  const renderReturnsSection = () => {
    if (returns.length === 0 && !can('create_sale_return')) return null;
    return (
      <View style={styles.returnsContainer}>
        <Text style={styles.returnsTitle}>Devoluciones</Text>
        <View style={styles.returnsStats}>
          <SummaryRow label="Devoluciones realizadas" value={returns.length.toString()} />
          <SummaryRow label="Total reembolsado" value={`$${totalRefunded.toFixed(2)}`} />
          <SummaryRow label="Saldo reembolsable" value={`$${totalReturnable.toFixed(2)}`} />
        </View>
        {sale.saleType === 'credit' ? (
          <View style={{ marginTop: 12, padding: 12, backgroundColor: '#FEF2F2', borderRadius: 8 }}>
            <Text style={{ color: '#B91C1C', textAlign: 'center' }}>Las devoluciones de ventas a crédito se implementarán en una etapa posterior.</Text>
          </View>
        ) : (
          can('create_sale_return') && hasReturnableItems && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('CreateSaleReturn', { saleId: sale.id })}
              style={({ pressed }) => [styles.returnButton, pressed && styles.pressedButton]}
            >
              <Text style={styles.returnButtonText}>Registrar devolución</Text>
            </Pressable>
          )
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={items}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<Text style={styles.emptyText}>No hay productos registrados en esta venta</Text>}
        ListHeaderComponent={<SaleHeader sale={sale} creditSale={creditSale} navigation={navigation} />}
        ListFooterComponent={
          <View>
            <View style={styles.footer}>
              <SummaryRow label="Productos diferentes" value={totals.differentProducts.toString()} />
              <SummaryRow label="Total de unidades" value={totals.units.toString()} />
              <SummaryRow label="Total vendido" value={`$${sale.total.toFixed(2)}`} />
              <SummaryRow label="Costo total" value={`$${totals.totalCost.toFixed(2)}`} />
              <SummaryRow label="Utilidad total" value={`$${totals.totalProfit.toFixed(2)}`} />
              <SummaryRow label="Margen de utilidad" value={`${sale.total > 0 ? ((totals.totalProfit / sale.total) * 100).toFixed(2) : '0.00'}%`} />
            </View>

            <View style={styles.ticketActions}>
              <Text style={styles.sectionTitle}>Ticket de Venta</Text>
              <View style={styles.ticketButtonsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('TicketPreview', { saleId: sale.id })}
                  style={[styles.ticketBtn, styles.ticketBtnView]}
                >
                  <Text style={styles.ticketBtnViewText}>Ver ticket</Text>
                </Pressable>
                
                {can('share_sale_ticket') && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={ticketActionInProgress}
                    onPress={handleShareTicket}
                    style={[styles.ticketBtn, styles.ticketBtnShare, ticketActionInProgress && styles.disabledBtn]}
                  >
                    {ticketActionInProgress ? <ActivityIndicator color="#1D4ED8" /> : <Text style={styles.ticketBtnShareText}>Compartir</Text>}
                  </Pressable>
                )}

                {can('print_sale_ticket') && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={ticketActionInProgress}
                    onPress={handlePrintTicket}
                    style={[styles.ticketBtn, styles.ticketBtnPrint, ticketActionInProgress && styles.disabledBtn]}
                  >
                    {ticketActionInProgress ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.ticketBtnPrintText}>Imprimir</Text>}
                  </Pressable>
                )}
              </View>
            </View>

            {renderReturnsSection()}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.productName}</Text>
              <Text style={styles.detail}>Código: {item.barcode}</Text>
              <Text style={styles.detail}>Precio unitario: ${item.unitPrice.toFixed(2)}</Text>
              {item.unitCost === 0 ? (
                <Text style={styles.warningText}>Costo histórico no disponible</Text>
              ) : (
                <>
                  <Text style={styles.detail}>Costo unitario: ${item.unitCost.toFixed(2)}</Text>
                  <Text style={styles.detail}>Costo total: ${item.totalCost.toFixed(2)}</Text>
                  <Text style={styles.profitText}>Utilidad: ${item.profit.toFixed(2)}</Text>
                </>
              )}
            </View>
            <View style={styles.itemValues}>
              <Text style={styles.quantity}>Cantidad: {formatQuantity(item.quantity, item.unitCode)}</Text>
              <Text style={styles.itemSubtotal}>${item.subtotal.toFixed(2)}</Text>
            </View>
          </View>
        )}
        style={styles.list}
      />
    </View>
  );
}

function SaleHeader({ sale, creditSale, navigation }: { sale: Sale, creditSale: CreditSale | null, navigation: any }) {
  const date = new Date(sale.createdAt);
  const formatted = `${date.toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric" })} ${date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
  
  const statusLabels: Record<string, string> = { pending: 'Pendiente', partial: 'Pago parcial', paid: 'Pagada' };
  
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{sale.folio}</Text>
      <Text style={styles.headerDetail}>{formatted}</Text>
      <View style={{ marginTop: 8, flexDirection: 'row', gap: 8 }}>
        <Text style={[styles.statusTag, { backgroundColor: sale.saleType === 'credit' ? '#FEF9C3' : '#DCFCE7', color: sale.saleType === 'credit' ? '#854D0E' : '#166534' }]}>
          {sale.saleType === 'credit' ? 'Crédito' : 'Contado'}
        </Text>
        {creditSale && (
          <Text style={[styles.statusTag, { backgroundColor: creditSale.status === 'paid' ? '#DCFCE7' : '#DBEAFE', color: creditSale.status === 'paid' ? '#166534' : '#1D4ED8' }]}>
            {statusLabels[creditSale.status] || creditSale.status}
          </Text>
        )}
      </View>

      {sale.userName && <Text style={styles.headerDetail}>Atendió: {sale.userName}</Text>}
      {sale.customerName && <Text style={styles.headerDetail}>Cliente: {sale.customerName}</Text>}
      <Text style={styles.headerDetail}>Método de pago: {sale.saleType === 'credit' ? 'No aplica' : PAYMENT_LABELS[sale.paymentMethod]}</Text>
      
      <View style={styles.headerTotals}>
        <SummaryRow label="Subtotal" value={`$${sale.subtotal.toFixed(2)}`} />
        <SummaryRow emphasized label="Total" value={`$${sale.total.toFixed(2)}`} />
        {sale.saleType === "cash" && (
          <>
            <SummaryRow label="Monto recibido" value={`$${(sale.amountReceived ?? 0).toFixed(2)}`} />
            <SummaryRow label="Cambio" value={`$${(sale.changeAmount ?? 0).toFixed(2)}`} />
          </>
        )}
        {sale.saleType === 'credit' && creditSale && (
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB' }}>
            <SummaryRow label="Total abonado" value={`$${creditSale.paidAmount.toFixed(2)}`} />
            <SummaryRow emphasized label="Saldo pendiente" value={`$${creditSale.pendingAmount.toFixed(2)}`} />
            {creditSale.dueDate && <Text style={[styles.headerDetail, { marginTop: 12, color: '#B91C1C' }]}>Vencimiento: {creditSale.dueDate}</Text>}
            <Pressable
              onPress={() => navigation.navigate('CustomerCredit', { customerId: creditSale.customerId })}
              style={{ marginTop: 16, backgroundColor: '#F3E8FF', padding: 12, borderRadius: 8, alignItems: 'center' }}
            >
              <Text style={{ color: '#7E22CE', fontWeight: '600' }}>Ver cuenta del cliente</Text>
            </Pressable>
          </View>
        )}
      </View>
      <Text style={styles.productsTitle}>Productos vendidos</Text>
    </View>
  );
}
function SummaryRow({ emphasized = false, label, value }: { emphasized?: boolean; label: string; value: string }) { return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, emphasized && styles.emphasized]}>{label}</Text><Text style={[styles.summaryValue, emphasized && styles.emphasized]}>{value}</Text></View>; }
function StatusView({ loading = false, message, onRetry }: { loading?: boolean; message: string; onRetry?: () => void }) { return <View style={styles.status}>{loading && <ActivityIndicator size="large" />}<Text style={styles.statusText}>{message}</Text>{onRetry && <Pressable onPress={onRetry} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable>}</View>; }

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", paddingHorizontal: 32 }, list: { width: "100%", maxWidth: 1000, alignSelf: "center" }, listContent: { paddingVertical: 32, paddingBottom: 48 }, header: { borderRadius: 16, backgroundColor: "#FFFFFF", padding: 26, marginBottom: 20 }, title: { color: "#1F2937", fontSize: 32, fontWeight: "700" }, headerDetail: { marginTop: 8, color: "#4B5563", fontSize: 17 }, headerTotals: { marginTop: 18, borderRadius: 12, backgroundColor: "#F9FAFB", padding: 18 }, productsTitle: { marginTop: 24, color: "#1F2937", fontSize: 22, fontWeight: "700" }, statusTag: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, fontSize: 14, fontWeight: '600', overflow: 'hidden' },
  separator: { height: 14 }, itemCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 24, borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 }, itemInfo: { flex: 1 }, itemName: { color: "#1F2937", fontSize: 20, fontWeight: "700" }, detail: { marginTop: 6, color: "#6B7280", fontSize: 16 }, warningText: { marginTop: 6, color: "#D97706", fontSize: 14, fontStyle: "italic" }, profitText: { marginTop: 6, color: "#059669", fontSize: 16, fontWeight: "600" }, itemValues: { alignItems: "flex-end", gap: 8 }, quantity: { color: "#374151", fontSize: 16, fontWeight: "600" }, itemSubtotal: { color: "#15803D", fontSize: 20, fontWeight: "700" },
  footer: { marginTop: 20, borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 }, summaryRow: { marginTop: 8, flexDirection: "row", justifyContent: "space-between", gap: 20 }, summaryLabel: { color: "#4B5563", fontSize: 17 }, summaryValue: { color: "#1F2937", fontSize: 17, fontWeight: "600" }, emphasized: { fontSize: 22, fontWeight: "700" }, emptyText: { marginTop: 30, color: "#6B7280", fontSize: 18, textAlign: "center" },
  status: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 }, statusText: { marginTop: 14, color: "#4B5563", fontSize: 18, textAlign: "center" }, retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#2563EB" }, retryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  returnsContainer: { marginTop: 20, borderRadius: 14, backgroundColor: "#FFFDF5", padding: 22, borderWidth: 1, borderColor: '#FEF08A' },
  returnsTitle: { color: "#854D0E", fontSize: 22, fontWeight: "700", marginBottom: 12 },
  returnsStats: { backgroundColor: "#FEF9C3", padding: 16, borderRadius: 10, marginBottom: 16 },
  returnButton: { backgroundColor: "#CA8A04", padding: 16, borderRadius: 10, alignItems: 'center' },
  returnButtonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  pressedButton: { opacity: 0.75 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 12 },
  ticketActions: { marginTop: 20, backgroundColor: '#FFFFFF', padding: 22, borderRadius: 14 },
  ticketButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  ticketBtn: { flex: 1, minWidth: 100, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  ticketBtnView: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB' },
  ticketBtnViewText: { color: '#374151', fontSize: 15, fontWeight: '600' },
  ticketBtnShare: { backgroundColor: '#DBEAFE', borderWidth: 1, borderColor: '#93C5FD' },
  ticketBtnShareText: { color: '#1D4ED8', fontSize: 15, fontWeight: '600' },
  ticketBtnPrint: { backgroundColor: '#2563EB' },
  ticketBtnPrintText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  disabledBtn: { opacity: 0.6 },
});
