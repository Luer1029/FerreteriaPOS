import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  countSalesItemsWithoutHistoricalCost,
  getInventoryValuation,
  getLeastSellingProductsByDateRange,
  getProfitSummaryByDateRange,
  getSalesByPaymentMethodSummary,
  getTopSellingProductsByDateRange,
} from '../database/reportsRepository';
import type { LowMovementProduct, ProfitSummary, TopSellingProduct } from '../types/businessReport';
import type { RootStackParamList } from '../types/navigation';
import { formatQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, 'AdvancedReports'>;

type DateFilter = 'today' | '7days' | 'month' | 'all';

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatPercentage(value: number): string {
  return `${value.toFixed(2)}%`;
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getStartOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function AdvancedReportsScreen({ navigation }: Props) {
  const [dateFilter, setDateFilter] = useState<DateFilter>('today');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<ProfitSummary | null>(null);
  const [paymentStats, setPaymentStats] = useState<any>(null);
  const [topProducts, setTopProducts] = useState<TopSellingProduct[]>([]);
  const [lowProducts, setLowProducts] = useState<LowMovementProduct[]>([]);
  const [inventoryValuation, setInventoryValuation] = useState<any>(null);
  const [missingCostCount, setMissingCostCount] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let startDate = new Date(0).toISOString();
      const endDate = new Date().toISOString();

      if (dateFilter === 'today') {
        startDate = getStartOfToday().toISOString();
      } else if (dateFilter === '7days') {
        const d = getStartOfToday();
        d.setDate(d.getDate() - 7);
        startDate = d.toISOString();
      } else if (dateFilter === 'month') {
        const d = getStartOfToday();
        d.setDate(1);
        startDate = d.toISOString();
      }

      const [
        sum,
        payStats,
        topProd,
        lowProd,
        invVal,
        missing
      ] = await Promise.all([
        getProfitSummaryByDateRange(startDate, endDate),
        getSalesByPaymentMethodSummary(startDate, endDate),
        getTopSellingProductsByDateRange(startDate, endDate),
        getLeastSellingProductsByDateRange(startDate, endDate),
        getInventoryValuation(),
        countSalesItemsWithoutHistoricalCost(startDate, endDate)
      ]);

      setSummary(sum);
      setPaymentStats(payStats);
      setTopProducts(topProd);
      setLowProducts(lowProd);
      setInventoryValuation(invVal);
      setMissingCostCount(missing);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar los reportes.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [dateFilter]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  if (loading && !summary) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.centerText}>Calculando reportes avanzados...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.retryBtn} onPress={loadData}>
          <Text style={styles.retryBtnText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  if (!summary || !paymentStats || !inventoryValuation) {
    return null;
  }

  const maxTopUnits = topProducts.length > 0 ? Math.max(...topProducts.map(p => p.unitsSold)) : 1;
  const maxLowStock = lowProducts.length > 0 ? Math.max(...lowProducts.map(p => p.stock)) : 1;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Reportes avanzados</Text>

      {/* Date Filters */}
      <View style={styles.filtersContainer}>
        {(['today', '7days', 'month', 'all'] as DateFilter[]).map((filter) => (
          <Pressable
            key={filter}
            onPress={() => setDateFilter(filter)}
            style={[styles.filterChip, dateFilter === filter && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, dateFilter === filter && styles.filterChipTextActive]}>
              {filter === 'today' ? 'Hoy' : filter === '7days' ? 'Últimos 7 días' : filter === 'month' ? 'Este mes' : 'Todas'}
            </Text>
          </Pressable>
        ))}
      </View>

      {missingCostCount > 0 && (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            ⚠️ Algunas ventas antiguas no tienen costo histórico, por lo que la utilidad del periodo puede ser menor a la real.
          </Text>
        </View>
      )}

      {/* Summary Cards */}
      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.cardValueAccent}>{formatCurrency(summary.grossRevenue)}</Text>
          <Text style={styles.cardLabel}>Ventas brutas</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValueDanger}>{formatCurrency(summary.totalRefunds)}</Text>
          <Text style={styles.cardLabel}>Devoluciones</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValueAccent}>{formatCurrency(summary.netRevenue)}</Text>
          <Text style={styles.cardLabel}>Ingresos netos</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValueDanger}>{formatCurrency(summary.netCostOfGoodsSold)}</Text>
          <Text style={styles.cardLabel}>Costo de mercancía neto</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValueSuccess}>{formatCurrency(summary.netGrossProfit)}</Text>
          <Text style={styles.cardLabel}>Utilidad bruta neta</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValuePrimary}>{formatPercentage(summary.profitMargin)}</Text>
          <Text style={styles.cardLabel}>Margen neto</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValue}>{summary.salesCount}</Text>
          <Text style={styles.cardLabel}>Ventas realizadas</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValue}>{summary.netUnitsSold}</Text>
          <Text style={styles.cardLabel}>Unidades netas vendidas</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardValue}>{formatCurrency(summary.averageTicket)}</Text>
          <Text style={styles.cardLabel}>Ticket promedio bruto</Text>
        </View>
      </View>

      {/* Payment Methods */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Métodos de pago</Text>
        <View style={styles.paymentRow}>
          <View style={styles.paymentCol}>
            <Text style={styles.paymentLabel}>Efectivo</Text>
            <Text style={styles.paymentValue}>{formatCurrency(paymentStats.cashTotal)}</Text>
            <Text style={styles.paymentCount}>{paymentStats.cashCount} transacciones</Text>
          </View>
          <View style={styles.paymentCol}>
            <Text style={styles.paymentLabel}>Tarjeta</Text>
            <Text style={styles.paymentValue}>{formatCurrency(paymentStats.cardTotal)}</Text>
            <Text style={styles.paymentCount}>{paymentStats.cardCount} transacciones</Text>
          </View>
          <View style={styles.paymentCol}>
            <Text style={styles.paymentLabel}>Transferencia</Text>
            <Text style={styles.paymentValue}>{formatCurrency(paymentStats.transferTotal)}</Text>
            <Text style={styles.paymentCount}>{paymentStats.transferCount} transacciones</Text>
          </View>
        </View>
      </View>

      {/* Top Selling Products */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Productos más vendidos (Top 10)</Text>
        {topProducts.length === 0 ? (
          <Text style={styles.emptyText}>No hay ventas en este periodo.</Text>
        ) : (
          topProducts.map((p, index) => {
            const widthPct = (p.unitsSold / maxTopUnits) * 100;
            return (
              <View key={p.productId} style={styles.listItem}>
                <View style={styles.listItemHeader}>
                  <Text style={styles.listItemTitle}>{index + 1}. {p.productName}</Text>
                  <Text style={styles.listItemSub}>Ingresos: {formatCurrency(p.revenue)} | Utilidad: {formatCurrency(p.profit)}</Text>
                </View>
                <View style={styles.barContainer}>
                  <View style={[styles.barFill, { width: `${widthPct}%`, backgroundColor: '#3B82F6' }]} />
                  <Text style={styles.barLabel}>{formatQuantity(p.unitsSold, p.unitCode)}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Least Selling Products */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Productos con poco movimiento (Bottom 10)</Text>
        {lowProducts.length === 0 ? (
          <Text style={styles.emptyText}>No hay productos registrados.</Text>
        ) : (
          lowProducts.map((p) => {
            const widthPct = (p.stock / maxLowStock) * 100;
            return (
              <View key={p.productId} style={styles.listItem}>
                <View style={styles.listItemHeader}>
                  <Text style={styles.listItemTitle}>{p.productName}</Text>
                  <Text style={styles.listItemSub}>
                    Vendidos: {p.unitsSold} | Última venta: {p.lastSaleAt ? formatDateTime(p.lastSaleAt) : 'Nunca'}
                  </Text>
                </View>
                <View style={styles.barContainer}>
                  <View style={[styles.barFill, { width: `${widthPct}%`, backgroundColor: '#F59E0B' }]} />
                  <Text style={styles.barLabel}>{formatQuantity(p.stock, p.unitCode)} en stock</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Inventory Valuation */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Valor del inventario actual</Text>
        <View style={styles.invRow}>
          <View style={styles.invCol}>
            <Text style={styles.invLabel}>Productos registrados</Text>
            <Text style={styles.invValue}>{inventoryValuation.totalProducts}</Text>
          </View>
          <View style={styles.invCol}>
            <Text style={styles.invLabel}>Unidades disponibles</Text>
            <Text style={styles.invValue}>{inventoryValuation.totalUnits}</Text>
          </View>
        </View>
        <View style={styles.invRow}>
          <View style={styles.invCol}>
            <Text style={styles.invLabel}>Valor a costo</Text>
            <Text style={styles.invValueAccent}>{formatCurrency(inventoryValuation.valuationAtCost)}</Text>
          </View>
          <View style={styles.invCol}>
            <Text style={styles.invLabel}>Valor a precio de venta</Text>
            <Text style={styles.invValueAccent}>{formatCurrency(inventoryValuation.valuationAtSalePrice)}</Text>
          </View>
        </View>
        <View style={styles.invRowSingle}>
          <Text style={styles.invLabel}>Utilidad potencial (bruta)</Text>
          <Text style={styles.invValueSuccess}>{formatCurrency(inventoryValuation.potentialGrossProfit)}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  content: { padding: 24, paddingBottom: 60, maxWidth: 1200, width: '100%', alignSelf: 'center' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  centerText: { marginTop: 16, fontSize: 16, color: '#4B5563' },
  errorText: { fontSize: 18, color: '#B91C1C', marginBottom: 16, textAlign: 'center' },
  retryBtn: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },

  title: { fontSize: 32, fontWeight: '700', color: '#1F2937', marginBottom: 24 },

  filtersContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  filterChipActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  filterChipText: { fontSize: 14, color: '#4B5563', fontWeight: '600' },
  filterChipTextActive: { color: '#2563EB' },

  warningBox: { backgroundColor: '#FEF3C7', padding: 16, borderRadius: 12, marginBottom: 24, borderWidth: 1, borderColor: '#F59E0B' },
  warningText: { color: '#92400E', fontSize: 15, fontWeight: '600' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 32 },
  card: { flex: 1, minWidth: 200, backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, elevation: 1 },
  cardValue: { fontSize: 28, fontWeight: '700', color: '#1F2937' },
  cardValueAccent: { fontSize: 28, fontWeight: '700', color: '#2563EB' },
  cardValueDanger: { fontSize: 28, fontWeight: '700', color: '#DC2626' },
  cardValueSuccess: { fontSize: 28, fontWeight: '700', color: '#059669' },
  cardValuePrimary: { fontSize: 28, fontWeight: '700', color: '#7C3AED' },
  cardLabel: { fontSize: 15, color: '#6B7280', marginTop: 8 },

  section: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, marginBottom: 24, elevation: 1 },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#1F2937', marginBottom: 20 },

  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  paymentCol: { flex: 1, minWidth: 150, backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12 },
  paymentLabel: { fontSize: 16, color: '#4B5563', fontWeight: '600', marginBottom: 8 },
  paymentValue: { fontSize: 24, color: '#1F2937', fontWeight: '700' },
  paymentCount: { fontSize: 14, color: '#6B7280', marginTop: 4 },

  listItem: { marginBottom: 16 },
  listItemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 8 },
  listItemTitle: { fontSize: 16, fontWeight: '700', color: '#374151' },
  listItemSub: { fontSize: 14, color: '#6B7280' },
  barContainer: { flexDirection: 'row', alignItems: 'center', height: 24, backgroundColor: '#F3F4F6', borderRadius: 12, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 12 },
  barLabel: { position: 'absolute', right: 8, fontSize: 12, color: '#4B5563', fontWeight: '700' },

  invRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 16 },
  invRowSingle: { marginTop: 8, backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12 },
  invCol: { flex: 1, minWidth: 200, backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12 },
  invLabel: { fontSize: 15, color: '#4B5563', marginBottom: 4 },
  invValue: { fontSize: 22, color: '#1F2937', fontWeight: '700' },
  invValueAccent: { fontSize: 22, color: '#2563EB', fontWeight: '700' },
  invValueSuccess: { fontSize: 24, color: '#059669', fontWeight: '700' },

  emptyText: { color: '#6B7280', fontSize: 16, fontStyle: 'italic' }
});
