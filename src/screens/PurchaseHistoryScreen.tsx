import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { getPurchasesByDateRange, getPurchasesSummaryByDateRange } from '../database/purchaseRepository';
import type { RootStackParamList } from '../types/navigation';
import type { Purchase } from '../types/purchase';

type Props = NativeStackScreenProps<RootStackParamList, 'PurchaseHistory'>;

type DateFilter = 'today' | '7days' | 'month' | 'all';
type StatusFilter = 'all' | 'paid' | 'pending';

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStartOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function PurchaseHistoryScreen({ navigation }: Props) {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [summary, setSummary] = useState({
    totalPurchases: 0,
    totalSpent: 0,
    totalUnitsPurchased: 0,
    paidPurchases: 0,
    pendingPurchases: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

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

      const [data, stats] = await Promise.all([
        getPurchasesByDateRange(startDate, endDate),
        getPurchasesSummaryByDateRange(startDate, endDate),
      ]);
      setPurchases(data);
      setSummary(stats);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar el historial.';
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

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (statusFilter !== 'all' && p.paymentStatus !== statusFilter) {
        return false;
      }
      const query = search.trim().toLowerCase();
      if (query) {
        return (
          p.folio.toLowerCase().includes(query) ||
          p.supplierName.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [purchases, statusFilter, search]);

  const renderPurchaseItem = ({ item }: { item: Purchase }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.folio}>{item.folio}</Text>
        <Text style={styles.date}>{formatDateTime(item.createdAt)}</Text>
      </View>
      <Text style={styles.supplier}>{item.supplierName}</Text>
      
      <View style={styles.row}>
        <Text style={styles.total}>{formatCurrency(item.total)}</Text>
        <View style={[styles.statusBadge, item.paymentStatus === 'paid' ? styles.statusPaid : styles.statusPending]}>
          <Text style={[styles.statusText, item.paymentStatus === 'paid' ? styles.statusTextPaid : styles.statusTextPending]}>
            {item.paymentStatus === 'paid' ? 'Pagada' : 'Pendiente'}
          </Text>
        </View>
      </View>

      {item.notes ? (
        <Text style={styles.notes} numberOfLines={2}>Notas: {item.notes}</Text>
      ) : null}
      
      {item.userName ? (
        <Text style={styles.user} numberOfLines={1}>Por: {item.userName}</Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('PurchaseDetail', { purchaseId: item.id })}
        style={({ pressed }) => [styles.detailBtn, pressed && styles.pressed]}
      >
        <Text style={styles.detailBtnText}>Ver detalle</Text>
      </Pressable>
    </View>
  );

  if (loading && purchases.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.centerText}>Cargando historial...</Text>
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

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredPurchases}
        keyExtractor={(item) => item.id}
        renderItem={renderPurchaseItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            <Text style={styles.title}>Historial de compras</Text>
            
            <View style={styles.summaryGrid}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryValue}>{summary.totalPurchases}</Text>
                <Text style={styles.summaryLabel}>Total de compras</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryValue, { color: '#059669' }]}>{formatCurrency(summary.totalSpent)}</Text>
                <Text style={styles.summaryLabel}>Total gastado</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryValue}>{summary.totalUnitsPurchased}</Text>
                <Text style={styles.summaryLabel}>Unidades compradas</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryValue, { color: '#D97706' }]}>{summary.pendingPurchases}</Text>
                <Text style={styles.summaryLabel}>Compras pendientes</Text>
              </View>
            </View>

            <View style={styles.filtersContainer}>
              <View style={styles.filterRow}>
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

              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por folio o proveedor..."
                value={search}
                onChangeText={setSearch}
              />

              <View style={styles.filterRow}>
                <Text style={styles.filterLabel}>Estado:</Text>
                {(['all', 'paid', 'pending'] as StatusFilter[]).map((status) => (
                  <Pressable
                    key={status}
                    onPress={() => setStatusFilter(status)}
                    style={[styles.filterChip, statusFilter === status && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, statusFilter === status && styles.filterChipTextActive]}>
                      {status === 'all' ? 'Todas' : status === 'paid' ? 'Pagadas' : 'Pendientes'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No se encontraron compras con los filtros actuales.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  centerText: { marginTop: 16, fontSize: 16, color: '#4B5563' },
  errorText: { fontSize: 18, color: '#B91C1C', marginBottom: 16, textAlign: 'center' },
  retryBtn: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryBtnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
  
  listContent: { padding: 24, paddingBottom: 60, maxWidth: 1000, width: '100%', alignSelf: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937', marginBottom: 24 },
  
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 24 },
  summaryCard: { flex: 1, minWidth: 200, backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, elevation: 1 },
  summaryValue: { fontSize: 28, fontWeight: '700', color: '#1F2937' },
  summaryLabel: { fontSize: 15, color: '#6B7280', marginTop: 4 },
  
  filtersContainer: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, marginBottom: 24, elevation: 1 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 16 },
  filterLabel: { fontSize: 16, color: '#374151', fontWeight: '600', marginRight: 8 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  filterChipActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  filterChipText: { fontSize: 14, color: '#4B5563', fontWeight: '500' },
  filterChipTextActive: { color: '#2563EB', fontWeight: '700' },
  
  searchInput: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12, fontSize: 16, backgroundColor: '#FFFFFF', marginBottom: 16 },
  
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, marginBottom: 16, elevation: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  folio: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  date: { fontSize: 14, color: '#6B7280' },
  supplier: { fontSize: 16, color: '#374151', marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  total: { fontSize: 22, fontWeight: '700', color: '#059669' },
  
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  statusPaid: { backgroundColor: '#D1FAE5' },
  statusPending: { backgroundColor: '#FEF3C7' },
  statusText: { fontSize: 14, fontWeight: '700' },
  statusTextPaid: { color: '#065F46' },
  statusTextPending: { color: '#92400E' },
  
  notes: { fontSize: 14, color: '#6B7280', fontStyle: 'italic', marginBottom: 8 },
  user: { fontSize: 13, color: '#9CA3AF', marginBottom: 16 },
  
  detailBtn: { borderWidth: 1, borderColor: '#2563EB', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  detailBtnText: { color: '#2563EB', fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.75 },
  
  emptyText: { textAlign: 'center', fontSize: 16, color: '#6B7280', marginTop: 32 },
});
