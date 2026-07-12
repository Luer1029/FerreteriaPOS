import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from '../context/AuthContext';
import { getAllSales, getSalesByDateRange, getSalesSummaryByDateRange, type SalesSummary } from '../database/salesRepository';
import type { PaymentMethod, Sale } from '../types/sale';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, "Reports">;
type DateFilter = "today" | "week" | "month" | "all";
type PaymentFilter = "all" | PaymentMethod;
const EMPTY_SUMMARY: SalesSummary = { totalSales: 0, totalRevenue: 0, totalItemsSold: 0, cashSales: 0, cardSales: 0, transferSales: 0 };
const PAYMENT_LABELS: Record<string, string> = { cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", credit: "Crédito" };

export function ReportsScreen({ navigation }: Props) {
  const { can } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [summary, setSummary] = useState<SalesSummary>(EMPTY_SUMMARY);
  const [todaySales, setTodaySales] = useState(0);
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter | 'credit'>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const range = getDateRange(dateFilter);
      const today = getDateRange("today");
      const [loadedSales, loadedSummary, todaySummary] = await Promise.all([
        dateFilter === "all" ? getAllSales() : getSalesByDateRange(range.start, range.end),
        getSalesSummaryByDateRange(range.start, range.end),
        getSalesSummaryByDateRange(today.start, today.end),
      ]);
      setSales(loadedSales); setSummary(loadedSummary); setTodaySales(todaySummary.totalSales);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "No fue posible cargar las ventas.");
    } finally { setLoading(false); }
  }, [dateFilter]);

  useEffect(() => { void loadSales(); }, [loadSales]);

  const searchedSales = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    if (!query) return sales;
    return sales.filter((sale) => [sale.folio, PAYMENT_LABELS[sale.saleType === 'credit' ? 'credit' : sale.paymentMethod], sale.customerName || ''].some((value) => value.toLocaleLowerCase("es-MX").includes(query)));
  }, [sales, search]);
  const visibleSales = useMemo(() => paymentFilter === "all" ? searchedSales : searchedSales.filter((sale) => (sale.saleType === 'credit' ? 'credit' : sale.paymentMethod) === paymentFilter), [paymentFilter, searchedSales]);

  if (loading) return <StatusView loading message="Cargando ventas..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadSales(); }} />;

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={visibleSales}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(sale) => sale.id}
        ListEmptyComponent={<Text style={styles.emptyText}>{sales.length === 0 ? "No hay ventas registradas" : "No se encontraron resultados"}</Text>}
        ListHeaderComponent={
          <View>
            <View style={styles.headerRow}>
              <Text style={styles.title}>Historial de ventas</Text>
              {can('view_advanced_reports') && (
                <Pressable onPress={() => navigation.navigate('AdvancedReports')} style={styles.advancedBtn}>
                  <Text style={styles.advancedBtnText}>Reportes avanzados</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.statistics}><Statistic label="Número total de ventas" value={summary.totalSales.toString()} /><Statistic label="Ingresos totales" value={`$${summary.totalRevenue.toFixed(2)}`} /><Statistic label="Unidades vendidas" value={summary.totalItemsSold.toString()} /><Statistic label="Ventas de hoy" value={todaySales.toString()} /></View>
            <View style={styles.filters}><QuickButton active={dateFilter === "today"} label="Hoy" onPress={() => setDateFilter("today")} /><QuickButton active={dateFilter === "week"} label="Últimos 7 días" onPress={() => setDateFilter("week")} /><QuickButton active={dateFilter === "month"} label="Este mes" onPress={() => setDateFilter("month")} /><QuickButton active={dateFilter === "all"} label="Todas" onPress={() => setDateFilter("all")} /></View>
            <TextInput accessibilityLabel="Buscar ventas" onChangeText={setSearch} placeholder="Buscar por folio, cliente o método de pago" placeholderTextColor="#6B7280" style={styles.searchInput} value={search} />
            <View style={styles.filters}><QuickButton active={paymentFilter === "all"} label="Todos" onPress={() => setPaymentFilter("all")} /><QuickButton active={paymentFilter === "cash"} label="Efectivo" onPress={() => setPaymentFilter("cash")} /><QuickButton active={paymentFilter === "card"} label="Tarjeta" onPress={() => setPaymentFilter("card")} /><QuickButton active={paymentFilter === "transfer"} label="Transferencia" onPress={() => setPaymentFilter("transfer")} /><QuickButton active={paymentFilter === "credit"} label="Crédito" onPress={() => setPaymentFilter("credit")} /></View>
          </View>
        }
        renderItem={({ item }) => <SaleRow sale={item} onDetail={() => navigation.navigate("SaleDetail", { saleId: item.id })} />}
        style={styles.list}
      />
    </View>
  );
}

function getDateRange(filter: DateFilter) {
  const now = new Date(); const end = new Date(now); end.setHours(23, 59, 59, 999);
  if (filter === "all") return { start: new Date(0).toISOString(), end: "9999-12-31T23:59:59.999Z" };
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  if (filter === "week") start.setDate(start.getDate() - 6);
  if (filter === "month") start.setDate(1);
  return { start: start.toISOString(), end: end.toISOString() };
}
function formatDate(value: string) {
  const date = new Date(value); return `${date.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" })} ${date.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`;
}

function Statistic({ label, value }: { label: string; value: string }) { return <View style={styles.statCard}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
function QuickButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) { return <Pressable onPress={onPress} style={[styles.filterButton, active && styles.filterActive]}><Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text></Pressable>; }
function SaleRow({ sale, onDetail }: { sale: Sale; onDetail: () => void }) {
  return <View style={styles.saleCard}><View style={styles.saleInfo}><Text style={styles.folio}>{sale.folio}</Text><Text style={styles.detail}>{formatDate(sale.createdAt)}</Text>{sale.customerName && <Text style={styles.detail}>Cliente: {sale.customerName}</Text>}{sale.userName && <Text style={styles.detail}>Atendió: {sale.userName}</Text>}<Text style={styles.detail}>Método: {sale.saleType === 'credit' ? 'Crédito' : PAYMENT_LABELS[sale.paymentMethod]}</Text>{sale.saleType === 'cash' && sale.paymentMethod === "cash" && <Text style={styles.detail}>Recibido: ${(sale.amountReceived ?? 0).toFixed(2)} · Cambio: ${(sale.changeAmount ?? 0).toFixed(2)}</Text>}</View><View style={styles.saleActions}><Text style={styles.total}>${sale.total.toFixed(2)}</Text><Pressable onPress={onDetail} style={styles.detailButton}><Text style={styles.detailButtonText}>Ver detalle</Text></Pressable></View></View>;
}
function StatusView({ loading = false, message, onRetry }: { loading?: boolean; message: string; onRetry?: () => void }) { return <View style={styles.status}>{loading && <ActivityIndicator size="large" />}<Text style={styles.statusText}>{message}</Text>{onRetry && <Pressable onPress={onRetry} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable>}</View>; }

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", paddingHorizontal: 32 }, list: { width: "100%", maxWidth: 1150, alignSelf: "center" }, listContent: { paddingVertical: 32, paddingBottom: 48 }, title: { color: "#1F2937", fontSize: 36, fontWeight: "700" },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, advancedBtn: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#EFF6FF', borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE' }, advancedBtnText: { color: '#2563EB', fontWeight: '700', fontSize: 16 },
  statistics: { marginTop: 24, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 16 }, statCard: { width: "23.5%", minHeight: 118, justifyContent: "center", borderRadius: 15, backgroundColor: "#FFFFFF", padding: 20 }, statValue: { color: "#1F2937", fontSize: 28, fontWeight: "700" }, statLabel: { marginTop: 6, color: "#6B7280", fontSize: 15 },
  filters: { marginTop: 18, flexDirection: "row", flexWrap: "wrap", gap: 10 }, filterButton: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 9, backgroundColor: "#FFFFFF", paddingHorizontal: 18 }, filterActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" }, filterText: { color: "#374151", fontSize: 16, fontWeight: "600" }, filterTextActive: { color: "#FFFFFF" }, searchInput: { minHeight: 56, marginTop: 20, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 10, backgroundColor: "#FFFFFF", color: "#1F2937", fontSize: 17, paddingHorizontal: 16 },
  separator: { height: 14 }, saleCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 24, borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 }, saleInfo: { flex: 1 }, folio: { color: "#1F2937", fontSize: 21, fontWeight: "700" }, detail: { marginTop: 6, color: "#4B5563", fontSize: 16 }, saleActions: { alignItems: "flex-end", gap: 12 }, total: { color: "#15803D", fontSize: 23, fontWeight: "700" }, detailButton: { minWidth: 130, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#2563EB", paddingHorizontal: 16 }, detailButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" }, emptyText: { marginTop: 40, color: "#6B7280", fontSize: 18, textAlign: "center" },
  status: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 }, statusText: { marginTop: 14, color: "#4B5563", fontSize: 18, textAlign: "center" }, retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: "#2563EB" }, retryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});
