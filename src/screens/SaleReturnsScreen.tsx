import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { getAllSaleReturns } from '../database/saleReturnRepository';
import type { RefundMethod, SaleReturn } from '../types/saleReturn';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'SaleReturns'>;

const REFUND_LABELS: Record<RefundMethod, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };
type DateFilter = 'all' | 'today' | 'last7' | 'thisMonth';
type MethodFilter = 'all' | RefundMethod;

export function SaleReturnsScreen({ navigation }: Props) {
  const [allReturns, setAllReturns] = useState<SaleReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFilter, setDateFilter] = useState<DateFilter>('today');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const returns = await getAllSaleReturns();
      setAllReturns(returns);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'No fue posible cargar el historial de devoluciones.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  // Apply filters
  const filteredReturns = allReturns.filter(ret => {
    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchFolio = ret.folio.toLowerCase().includes(q);
      const matchSale = ret.saleFolio.toLowerCase().includes(q);
      const matchUser = ret.userName.toLowerCase().includes(q);
      const matchReason = ret.reason.toLowerCase().includes(q);
      if (!matchFolio && !matchSale && !matchUser && !matchReason) return false;
    }

    // Method
    if (methodFilter !== 'all' && ret.refundMethod !== methodFilter) return false;

    // Date
    if (dateFilter !== 'all') {
      const date = new Date(ret.createdAt);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (dateFilter === 'today') {
        if (date < today) return false;
      } else if (dateFilter === 'last7') {
        const last7 = new Date(today);
        last7.setDate(today.getDate() - 7);
        if (date < last7) return false;
      } else if (dateFilter === 'thisMonth') {
        if (date.getMonth() !== today.getMonth() || date.getFullYear() !== today.getFullYear()) return false;
      }
    }

    return true;
  });

  // Calculate stats based on filtered
  const stats = {
    count: filteredReturns.length,
    totalRefunded: filteredReturns.reduce((acc, curr) => acc + curr.totalRefund, 0),
    cashReturns: filteredReturns.filter(r => r.refundMethod === 'cash').length,
  };

  if (loading && allReturns.length === 0) return <StatusView loading message="Cargando devoluciones..." />;
  if (error && allReturns.length === 0) return <StatusView message={error} onRetry={() => { void loadData(); }} />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Historial de devoluciones</Text>
        
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.count}</Text>
            <Text style={styles.statLabel}>Devoluciones</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#FEE2E2' }]}>
            <Text style={[styles.statValue, { color: '#B91C1C' }]}>${stats.totalRefunded.toFixed(2)}</Text>
            <Text style={styles.statLabel}>Total reembolsado</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.cashReturns}</Text>
            <Text style={styles.statLabel}>En efectivo</Text>
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filtersSection}>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar folio, usuario o motivo..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillContainer}>
            {(['today', 'last7', 'thisMonth', 'all'] as DateFilter[]).map(filter => (
              <Pressable
                key={filter}
                onPress={() => setDateFilter(filter)}
                style={[styles.pill, dateFilter === filter && styles.pillActive]}
              >
                <Text style={[styles.pillText, dateFilter === filter && styles.pillTextActive]}>
                  {filter === 'today' ? 'Hoy' : filter === 'last7' ? 'Últimos 7 días' : filter === 'thisMonth' ? 'Este mes' : 'Todas'}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillContainer}>
            {(['all', 'cash', 'card', 'transfer'] as MethodFilter[]).map(filter => (
              <Pressable
                key={filter}
                onPress={() => setMethodFilter(filter)}
                style={[styles.pill, methodFilter === filter && styles.pillActive]}
              >
                <Text style={[styles.pillText, methodFilter === filter && styles.pillTextActive]}>
                  {filter === 'all' ? 'Todos los métodos' : REFUND_LABELS[filter as RefundMethod]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>

      <FlatList
        data={filteredReturns}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No hay devoluciones que coincidan con los filtros.</Text>
        }
        renderItem={({ item }) => (
          <Pressable 
            style={styles.card}
            onPress={() => navigation.navigate('SaleReturnDetail', { returnId: item.id })}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardFolio}>{item.folio}</Text>
              <Text style={styles.cardTotal}>${item.totalRefund.toFixed(2)}</Text>
            </View>
            <Text style={styles.cardDetail}>Venta original: {item.saleFolio}</Text>
            <Text style={styles.cardDetail}>Método: {REFUND_LABELS[item.refundMethod]}</Text>
            <Text style={styles.cardDetail}>Usuario: {item.userName}</Text>
            <Text style={styles.cardDetail}>Motivo: {item.reason}</Text>
            <Text style={styles.cardDate}>
              {new Date(item.createdAt).toLocaleString('es-MX')}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

function StatusView({ loading = false, message, onRetry }: { loading?: boolean; message: string; onRetry?: () => void }) { 
  return (
    <View style={styles.status}>
      {loading && <ActivityIndicator size="large" />}
      <Text style={styles.statusText}>{message}</Text>
      {onRetry && <Pressable onPress={onRetry} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  header: { backgroundColor: '#FFFFFF', padding: 24, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '700', color: '#1F2937', marginBottom: 20 },
  statsContainer: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#F3F4F6', padding: 16, borderRadius: 12 },
  statValue: { fontSize: 24, fontWeight: '700', color: '#1F2937' },
  statLabel: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  filtersSection: { gap: 12 },
  searchInput: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 16, height: 48, fontSize: 16 },
  pillContainer: { flexDirection: 'row' },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F3F4F6', marginRight: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  pillActive: { backgroundColor: '#DBEAFE', borderColor: '#BFDBFE' },
  pillText: { color: '#4B5563', fontSize: 14, fontWeight: '600' },
  pillTextActive: { color: '#1D4ED8' },
  listContent: { padding: 24, paddingBottom: 48 },
  separator: { height: 16 },
  card: { backgroundColor: '#FFFFFF', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardFolio: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  cardTotal: { fontSize: 20, fontWeight: '700', color: '#B91C1C' },
  cardDetail: { fontSize: 15, color: '#4B5563', marginBottom: 4 },
  cardDate: { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'right' },
  emptyText: { textAlign: 'center', color: '#6B7280', fontSize: 16, marginTop: 40 },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 14, color: '#4B5563', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#2563EB' },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
