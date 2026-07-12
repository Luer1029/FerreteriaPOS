import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, FlatList, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { getCustomerById } from '../database/customerRepository';
import { getCustomerCreditSales, getCustomerCreditSummary } from '../database/customerCreditRepository';
import type { CreditSale } from '../types/customerCredit';
import { useAuth } from '../context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerCredit'>;

const STATUS_LABELS: Record<string, string> = { pending: 'Pendiente', partial: 'Pago parcial', paid: 'Pagada', overdue: 'Vencida' };

export function CustomerCreditScreen({ navigation, route }: Props) {
  const { customerId } = route.params;
  const { can } = useAuth();
  
  const [customer, setCustomer] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [sales, setSales] = useState<CreditSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'partial' | 'paid' | 'overdue'>('all');

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [cust, sum, salesData] = await Promise.all([
        getCustomerById(customerId),
        getCustomerCreditSummary(customerId),
        getCustomerCreditSales(customerId)
      ]);
      setCustomer(cust);
      setSummary(sum);
      setSales(salesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar la cuenta');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      void loadData();
    });
    return unsubscribe;
  }, [navigation, loadData]);

  const filteredSales = sales.filter(s => {
    if (filter === 'all') return true;
    if (filter === 'overdue') return s.status !== 'paid' && s.dueDate && new Date(s.dueDate) < new Date();
    return s.status === filter;
  });

  if (loading && !customer) return <View style={styles.center}><ActivityIndicator size="large" /></View>;
  if (error || !customer) return <View style={styles.center}><Text style={styles.error}>{error || 'Cliente no encontrado'}</Text><Pressable onPress={loadData} style={styles.btn}><Text style={styles.btnText}>Reintentar</Text></Pressable></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredSales}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Cuenta de Crédito</Text>
              <Text style={styles.subtitle}>{customer.name}</Text>
              
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: '#FEE2E2' }]}>
                  <Text style={[styles.statValue, { color: '#B91C1C' }]}>${summary?.totalPending.toFixed(2) || '0.00'}</Text>
                  <Text style={styles.statLabel}>Saldo Total Pendiente</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#DBEAFE' }]}>
                  <Text style={[styles.statValue, { color: '#1D4ED8' }]}>${summary?.originalCreditAmount.toFixed(2) || '0.00'}</Text>
                  <Text style={styles.statLabel}>Total Vendido a Crédito</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#DCFCE7' }]}>
                  <Text style={[styles.statValue, { color: '#166534' }]}>${summary?.totalPaid.toFixed(2) || '0.00'}</Text>
                  <Text style={styles.statLabel}>Total Abonado</Text>
                </View>
                {summary?.overdueAmount > 0 && (
                  <View style={[styles.statBox, { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1 }]}>
                    <Text style={[styles.statValue, { color: '#DC2626' }]}>${summary.overdueAmount.toFixed(2)}</Text>
                    <Text style={styles.statLabel}>{summary.overdueSalesCount} cuentas vencidas</Text>
                  </View>
                )}
              </View>

              {can('create_customer_payment') && (summary?.totalPending > 0) && (
                <Pressable
                  style={styles.payBtn}
                  onPress={() => navigation.navigate('AddCustomerPayment', { customerId: customer.id })}
                >
                  <Text style={styles.payBtnText}>Registrar abono general</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.filters}>
              {(['all', 'pending', 'partial', 'paid', 'overdue'] as const).map(f => (
                <Pressable
                  key={f}
                  style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
                  onPress={() => setFilter(f)}
                >
                  <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                    {f === 'all' ? 'Todas' : STATUS_LABELS[f]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        }
        renderItem={({ item }) => {
          const isOverdue = item.status !== 'paid' && item.dueDate && new Date(item.dueDate) < new Date();
          return (
            <View style={[styles.itemCard, isOverdue && styles.itemCardOverdue]}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemFolio}>{item.saleFolio}</Text>
                <Text style={[styles.statusTag, { backgroundColor: isOverdue ? '#FEE2E2' : item.status === 'paid' ? '#DCFCE7' : '#FEF9C3', color: isOverdue ? '#B91C1C' : item.status === 'paid' ? '#166534' : '#854D0E' }]}>
                  {isOverdue ? 'Vencida' : STATUS_LABELS[item.status]}
                </Text>
              </View>
              <Text style={styles.itemDate}>Fecha: {new Date(item.createdAt).toLocaleDateString()}</Text>
              {item.dueDate && <Text style={[styles.itemDate, isOverdue && { color: '#DC2626', fontWeight: 'bold' }]}>Vencimiento: {item.dueDate}</Text>}
              
              <View style={styles.itemTotals}>
                <View>
                  <Text style={styles.totalLabel}>Original</Text>
                  <Text style={styles.totalValue}>${item.originalAmount.toFixed(2)}</Text>
                </View>
                <View>
                  <Text style={styles.totalLabel}>Abonado</Text>
                  <Text style={styles.totalValue}>${item.paidAmount.toFixed(2)}</Text>
                </View>
                <View>
                  <Text style={styles.totalLabel}>Pendiente</Text>
                  <Text style={[styles.totalValue, { color: '#B91C1C' }]}>${item.pendingAmount.toFixed(2)}</Text>
                </View>
              </View>

              <View style={styles.itemActions}>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => navigation.navigate('SaleDetail', { saleId: item.saleId })}
                >
                  <Text style={styles.actionBtnText}>Ver venta</Text>
                </Pressable>
                {can('create_customer_payment') && item.pendingAmount > 0 && (
                  <Pressable
                    style={[styles.actionBtn, { backgroundColor: '#10B981', borderColor: '#10B981' }]}
                    onPress={() => navigation.navigate('AddCustomerPayment', { customerId: customer.id, creditSaleId: item.id })}
                  >
                    <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>Registrar abono</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No hay cuentas en esta categoría.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  list: { padding: 24, maxWidth: 800, alignSelf: 'center', width: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: '#DC2626', fontSize: 18, marginBottom: 16 },
  btn: { backgroundColor: '#2563EB', padding: 12, borderRadius: 8 },
  btnText: { color: '#FFF', fontWeight: 'bold' },
  card: { backgroundColor: '#FFF', padding: 24, borderRadius: 16, marginBottom: 24 },
  title: { fontSize: 24, fontWeight: '700', color: '#1F2937' },
  subtitle: { fontSize: 18, color: '#4B5563', marginBottom: 20 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginBottom: 24 },
  statBox: { flex: 1, minWidth: '45%', padding: 20, borderRadius: 12, alignItems: 'center' },
  statValue: { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  statLabel: { fontSize: 14, color: '#4B5563' },
  payBtn: { backgroundColor: '#10B981', padding: 16, borderRadius: 12, alignItems: 'center' },
  payBtnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  filters: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 16 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB' },
  filterBtnActive: { backgroundColor: '#1F2937' },
  filterText: { color: '#4B5563', fontWeight: '600' },
  filterTextActive: { color: '#FFF' },
  itemCard: { backgroundColor: '#FFF', padding: 20, borderRadius: 12, marginBottom: 16 },
  itemCardOverdue: { borderWidth: 1, borderColor: '#FECACA' },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  itemFolio: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  statusTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 12, fontWeight: '600', overflow: 'hidden' },
  itemDate: { color: '#6B7280', fontSize: 14 },
  itemTotals: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 16 },
  totalLabel: { fontSize: 13, color: '#6B7280' },
  totalValue: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginTop: 4 },
  itemActions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  actionBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center', backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB' },
  actionBtnText: { color: '#374151', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#6B7280', marginTop: 32, fontSize: 16 }
});
