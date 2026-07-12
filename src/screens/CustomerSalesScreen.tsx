import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { getDatabase, initializeDatabase } from '../database/database';
import type { Sale } from '../types/sale';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerSales'>;

export function CustomerSalesScreen({ navigation, route }: Props) {
  const { customerId } = route.params;
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await initializeDatabase();
      const db = await getDatabase();
      const rows = await db.getAllAsync<any>(
        'SELECT * FROM sales WHERE customer_id = ? ORDER BY created_at DESC',
        [customerId]
      );
      
      const mapped = rows.map(row => ({
        id: row.id,
        folio: row.folio,
        subtotal: Number(row.subtotal),
        total: Number(row.total),
        paymentMethod: row.payment_method,
        amountReceived: row.amount_received === null ? null : Number(row.amount_received),
        changeAmount: row.change_amount === null ? null : Number(row.change_amount),
        createdAt: row.created_at,
        cashSessionId: row.cash_session_id,
        userId: row.user_id,
        userName: row.user_name,
        customerId: row.customer_id,
        customerName: row.customer_name,
        saleType: row.sale_type || 'cash',
        creditStatus: row.credit_status
      }));
      
      setSales(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar las compras');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const PAYMENT_LABELS: Record<string, string> = {
    cash: 'Efectivo',
    card: 'Tarjeta',
    transfer: 'Transferencia'
  };

  const renderItem = ({ item }: { item: Sale }) => {
    const date = new Date(item.createdAt);
    const formattedDate = `${date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })} ${date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`;
    
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.folio}>{item.folio}</Text>
          <Text style={styles.date}>{formattedDate}</Text>
        </View>
        
        <View style={styles.cardBody}>
          <View style={styles.infoCol}>
            <Text style={styles.label}>Total</Text>
            <Text style={styles.total}>${item.total.toFixed(2)}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.label}>Método</Text>
            <Text style={styles.value}>{PAYMENT_LABELS[item.paymentMethod] || item.paymentMethod}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.label}>Atendió</Text>
            <Text style={styles.value}>{item.userName || '-'}</Text>
          </View>
        </View>

        <Pressable
          style={styles.detailBtn}
          onPress={() => navigation.navigate('SaleDetail', { saleId: item.id })}
        >
          <Text style={styles.detailBtnText}>Ver detalle</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {loading && sales.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={loadSales}>
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={sales}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Este cliente no tiene compras registradas.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  listContainer: { padding: 24, gap: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', paddingBottom: 12 },
  folio: { fontSize: 18, fontWeight: '700', color: '#111827' },
  date: { fontSize: 14, color: '#6B7280' },
  cardBody: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  infoCol: { flex: 1 },
  label: { fontSize: 13, color: '#6B7280', marginBottom: 4 },
  value: { fontSize: 15, color: '#374151', fontWeight: '500' },
  total: { fontSize: 18, color: '#15803D', fontWeight: '700' },
  detailBtn: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  detailBtnText: { color: '#374151', fontSize: 15, fontWeight: '600' },
  errorText: { color: '#DC2626', fontSize: 16, textAlign: 'center', marginBottom: 16 },
  retryButton: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', padding: 48 },
  emptyText: { color: '#6B7280', fontSize: 16 },
});
