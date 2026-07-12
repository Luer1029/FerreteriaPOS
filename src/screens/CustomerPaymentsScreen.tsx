import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TextInput, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { getCustomerById } from '../database/customerRepository';
import { getCustomerPayments } from '../database/customerCreditRepository';
import type { CustomerPayment } from '../types/customerCredit';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerPayments'>;

const PAYMENT_LABELS: Record<string, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };

export function CustomerPaymentsScreen({ navigation, route }: Props) {
  const { customerId } = route.params;
  
  const [customer, setCustomer] = useState<any>(null);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'cash' | 'card' | 'transfer'>('all');

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const cust = await getCustomerById(customerId);
      const payData = await getCustomerPayments(customerId);
      setCustomer(cust);
      setPayments(payData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar historial');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => { void loadData(); });
    return unsubscribe;
  }, [navigation, loadData]);

  const filteredPayments = payments.filter(p => {
    if (methodFilter !== 'all' && p.paymentMethod !== methodFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !p.folio.toLowerCase().includes(q) &&
        !p.userName.toLowerCase().includes(q) &&
        !(p.notes && p.notes.toLowerCase().includes(q))
      ) return false;
    }
    return true;
  });

  if (loading && !customer) return <View style={styles.center}><ActivityIndicator size="large" /></View>;
  if (error || !customer) return <View style={styles.center}><Text style={styles.error}>{error || 'Cliente no encontrado'}</Text></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredPayments}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={styles.headerCard}>
              <Text style={styles.title}>Historial de Abonos</Text>
              <Text style={styles.subtitle}>{customer.name}</Text>
            </View>

            <View style={styles.filtersContainer}>
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar por folio, usuario o notas..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              <View style={styles.filtersRow}>
                {(['all', 'cash', 'card', 'transfer'] as const).map(f => (
                  <Pressable
                    key={f}
                    style={[styles.filterBtn, methodFilter === f && styles.filterBtnActive]}
                    onPress={() => setMethodFilter(f)}
                  >
                    <Text style={[styles.filterText, methodFilter === f && styles.filterTextActive]}>
                      {f === 'all' ? 'Todos' : PAYMENT_LABELS[f]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={styles.folio}>{item.folio}</Text>
              <Text style={styles.amount}>${item.amount.toFixed(2)}</Text>
            </View>
            <Text style={styles.detail}>Fecha: {new Date(item.createdAt).toLocaleString()}</Text>
            <Text style={styles.detail}>Método: {PAYMENT_LABELS[item.paymentMethod]}</Text>
            <Text style={styles.detail}>Registrado por: {item.userName}</Text>
            {item.creditSaleId && <Text style={styles.detailRef}>Ref. Venta: Especificada</Text>}
            {item.notes && (
              <View style={styles.notesBox}>
                <Text style={styles.notesText}>{item.notes}</Text>
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No hay abonos registrados.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  list: { padding: 24, maxWidth: 800, alignSelf: 'center', width: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  error: { color: '#DC2626', fontSize: 18 },
  headerCard: { backgroundColor: '#FFF', padding: 24, borderRadius: 16, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#111827' },
  subtitle: { fontSize: 18, color: '#4B5563', marginTop: 4 },
  filtersContainer: { marginBottom: 24 },
  searchInput: { backgroundColor: '#FFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', marginBottom: 12, fontSize: 16 },
  filtersRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB' },
  filterBtnActive: { backgroundColor: '#1F2937' },
  filterText: { color: '#4B5563', fontWeight: '600' },
  filterTextActive: { color: '#FFF' },
  itemCard: { backgroundColor: '#FFF', padding: 20, borderRadius: 12, marginBottom: 16 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  folio: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
  amount: { fontSize: 20, fontWeight: 'bold', color: '#059669' },
  detail: { fontSize: 14, color: '#6B7280', marginBottom: 4 },
  detailRef: { fontSize: 14, color: '#2563EB', marginTop: 4, fontWeight: '500' },
  notesBox: { backgroundColor: '#F9FAFB', padding: 12, borderRadius: 8, marginTop: 12 },
  notesText: { color: '#4B5563', fontStyle: 'italic' },
  empty: { textAlign: 'center', color: '#6B7280', marginTop: 32, fontSize: 16 }
});
