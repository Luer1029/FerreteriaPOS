import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TextInput, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { getAllCustomersCreditSummary } from '../database/customerCreditRepository';

type Props = NativeStackScreenProps<RootStackParamList, 'CreditAccounts'>;

export function CreditAccountsScreen({ navigation }: Props) {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterOverdue, setFilterOverdue] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await getAllCustomersCreditSummary();
      setAccounts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar las cuentas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => { void loadData(); });
    return unsubscribe;
  }, [navigation, loadData]);

  const filteredAccounts = accounts.filter(acc => {
    if (filterOverdue && acc.overdueAmount <= 0) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!acc.customerName.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const totalPending = accounts.reduce((sum, acc) => sum + acc.totalPending, 0);
  const totalOverdue = accounts.reduce((sum, acc) => sum + acc.overdueAmount, 0);
  const totalCustomers = accounts.length;

  if (loading && accounts.length === 0) return <View style={styles.center}><ActivityIndicator size="large" /></View>;
  if (error && accounts.length === 0) return <View style={styles.center}><Text style={styles.error}>{error}</Text><Pressable onPress={loadData} style={styles.retryBtn}><Text style={styles.retryText}>Reintentar</Text></Pressable></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredAccounts}
        keyExtractor={item => item.customerId}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={styles.headerCard}>
              <Text style={styles.title}>Cuentas por Cobrar</Text>
              <Text style={styles.subtitle}>Gestión de créditos y saldos pendientes</Text>
              
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: '#F3F4F6' }]}>
                  <Text style={[styles.statValue, { color: '#1F2937' }]}>{totalCustomers}</Text>
                  <Text style={styles.statLabel}>Clientes con Deuda</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.statValue, { color: '#B45309' }]}>${totalPending.toFixed(2)}</Text>
                  <Text style={styles.statLabel}>Cartera Total</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FECACA' }]}>
                  <Text style={[styles.statValue, { color: '#B91C1C' }]}>${totalOverdue.toFixed(2)}</Text>
                  <Text style={styles.statLabel}>Cartera Vencida</Text>
                </View>
              </View>
            </View>

            <View style={styles.filtersContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por nombre del cliente..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <Pressable
                style={[styles.filterBtn, filterOverdue && styles.filterBtnActive]}
                onPress={() => setFilterOverdue(!filterOverdue)}
              >
                <Text style={[styles.filterText, filterOverdue && styles.filterTextActive]}>
                  {filterOverdue ? 'Mostrando sólo cuentas vencidas' : 'Mostrar sólo cuentas vencidas'}
                </Text>
              </Pressable>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <Pressable
            style={[styles.itemCard, item.overdueAmount > 0 && styles.itemCardOverdue]}
            onPress={() => navigation.navigate('CustomerCredit', { customerId: item.customerId })}
          >
            <View style={styles.itemHeader}>
              <Text style={styles.customerName}>{item.customerName}</Text>
              <Text style={styles.totalPending}>${item.totalPending.toFixed(2)}</Text>
            </View>
            <View style={styles.itemDetails}>
              <Text style={styles.detailText}>{item.pendingSalesCount} {item.pendingSalesCount === 1 ? 'venta pendiente' : 'ventas pendientes'}</Text>
              {item.customerPhone ? <Text style={styles.detailText}>Tel: {item.customerPhone}</Text> : null}
            </View>
            {item.overdueAmount > 0 && (
              <View style={styles.overdueAlert}>
                <Text style={styles.overdueText}>Vencido: ${item.overdueAmount.toFixed(2)} ({item.overdueSalesCount} {item.overdueSalesCount === 1 ? 'venta' : 'ventas'})</Text>
              </View>
            )}
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay cuentas por cobrar registradas o no coinciden con la búsqueda.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  list: { padding: 24, maxWidth: 800, alignSelf: 'center', width: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: '#DC2626', fontSize: 18, marginBottom: 16 },
  retryBtn: { backgroundColor: '#2563EB', padding: 12, borderRadius: 8 },
  retryText: { color: '#FFF', fontWeight: 'bold' },
  headerCard: { backgroundColor: '#FFF', padding: 24, borderRadius: 16, marginBottom: 24 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#111827' },
  subtitle: { fontSize: 16, color: '#4B5563', marginTop: 4, marginBottom: 24 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  statBox: { flex: 1, minWidth: '30%', padding: 16, borderRadius: 12, alignItems: 'center' },
  statValue: { fontSize: 24, fontWeight: 'bold', marginBottom: 4 },
  statLabel: { fontSize: 14, color: '#4B5563' },
  filtersContainer: { marginBottom: 20 },
  searchInput: { backgroundColor: '#FFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', marginBottom: 12, fontSize: 16 },
  filterBtn: { alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB' },
  filterBtnActive: { backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#FECACA' },
  filterText: { color: '#4B5563', fontWeight: '600' },
  filterTextActive: { color: '#B91C1C' },
  itemCard: { backgroundColor: '#FFF', padding: 20, borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  itemCardOverdue: { borderColor: '#FECACA', borderWidth: 2 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  customerName: { fontSize: 18, fontWeight: 'bold', color: '#1F2937' },
  totalPending: { fontSize: 20, fontWeight: 'bold', color: '#111827' },
  itemDetails: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  detailText: { color: '#6B7280', fontSize: 14 },
  overdueAlert: { backgroundColor: '#FEF2F2', padding: 8, borderRadius: 6, marginTop: 4 },
  overdueText: { color: '#B91C1C', fontSize: 14, fontWeight: '600' },
  empty: { textAlign: 'center', color: '#6B7280', marginTop: 32, fontSize: 16 }
});
