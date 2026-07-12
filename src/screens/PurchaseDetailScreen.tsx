import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getPurchaseById, getPurchaseItemsByPurchaseId } from '../database/purchaseRepository';
import type { RootStackParamList } from '../types/navigation';
import type { Purchase, PurchaseItem } from '../types/purchase';

type Props = NativeStackScreenProps<RootStackParamList, 'PurchaseDetail'>;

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

export function PurchaseDetailScreen({ navigation, route }: Props) {
  const { purchaseId } = route.params;

  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const foundPurchase = await getPurchaseById(purchaseId);
      if (!foundPurchase) {
        throw new Error('La compra no existe.');
      }
      const foundItems = await getPurchaseItemsByPurchaseId(purchaseId);
      
      setPurchase(foundPurchase);
      setItems(foundItems);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar el detalle.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [purchaseId]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  if (loading && !purchase) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.centerText}>Cargando detalle...</Text>
      </View>
    );
  }

  if (error || !purchase) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error || 'Compra no encontrada.'}</Text>
        <Pressable style={styles.retryBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.retryBtnText}>Regresar</Text>
        </Pressable>
      </View>
    );
  }

  const renderItem = ({ item }: { item: PurchaseItem }) => (
    <View style={styles.itemCard}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemName}>{item.productName}</Text>
        <Text style={styles.itemSubtotal}>{formatCurrency(item.subtotal)}</Text>
      </View>
      <Text style={styles.itemBarcode}>Cód: {item.barcode}</Text>
      <View style={styles.itemRow}>
        <Text style={styles.itemDetail}>{item.quantity} x {formatCurrency(item.unitCost)}</Text>
        <Text style={styles.itemStock}>Stock: {item.previousStock} → {item.newStock}</Text>
      </View>
    </View>
  );

  const totalUnits = items.reduce((acc, curr) => acc + curr.quantity, 0);

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerCard}>
            <View style={styles.headerRow}>
              <Text style={styles.folio}>{purchase.folio}</Text>
              <View style={[styles.statusBadge, purchase.paymentStatus === 'paid' ? styles.statusPaid : styles.statusPending]}>
                <Text style={[styles.statusText, purchase.paymentStatus === 'paid' ? styles.statusTextPaid : styles.statusTextPending]}>
                  {purchase.paymentStatus === 'paid' ? 'Pagada' : 'Pendiente'}
                </Text>
              </View>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>Proveedor:</Text>
              <Text style={styles.value}>{purchase.supplierName}</Text>
            </View>
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>Fecha:</Text>
              <Text style={styles.value}>{formatDateTime(purchase.createdAt)}</Text>
            </View>

            {purchase.userName ? (
              <View style={styles.infoRow}>
                <Text style={styles.label}>Registró:</Text>
                <Text style={styles.value}>{purchase.userName}</Text>
              </View>
            ) : null}
            
            {purchase.notes ? (
              <View style={styles.infoRow}>
                <Text style={styles.label}>Notas:</Text>
                <Text style={styles.value}>{purchase.notes}</Text>
              </View>
            ) : null}

            <View style={styles.divider} />
            
            <View style={styles.infoRow}>
              <Text style={styles.label}>Subtotal:</Text>
              <Text style={styles.valueTotal}>{formatCurrency(purchase.subtotal)}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Total:</Text>
              <Text style={styles.valueTotalAccent}>{formatCurrency(purchase.total)}</Text>
            </View>
            
            <Text style={styles.itemsTitle}>Productos ({items.length})</Text>
          </View>
        }
        ListFooterComponent={
          <View style={styles.footerCard}>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Productos diferentes:</Text>
              <Text style={styles.value}>{items.length}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>Total de unidades:</Text>
              <Text style={styles.value}>{totalUnits}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.label}>Total pagado/a pagar:</Text>
              <Text style={styles.valueTotalAccent}>{formatCurrency(purchase.total)}</Text>
            </View>
          </View>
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
  
  listContent: { padding: 24, paddingBottom: 60, maxWidth: 800, width: '100%', alignSelf: 'center' },
  
  headerCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 24, marginBottom: 16, elevation: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  folio: { fontSize: 24, fontWeight: '700', color: '#1F2937' },
  
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  statusPaid: { backgroundColor: '#D1FAE5' },
  statusPending: { backgroundColor: '#FEF3C7' },
  statusText: { fontSize: 14, fontWeight: '700' },
  statusTextPaid: { color: '#065F46' },
  statusTextPending: { color: '#92400E' },
  
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  label: { fontSize: 16, color: '#4B5563', fontWeight: '500' },
  value: { fontSize: 16, color: '#1F2937', fontWeight: '600', flex: 1, textAlign: 'right', marginLeft: 16 },
  valueTotal: { fontSize: 18, color: '#1F2937', fontWeight: '700' },
  valueTotalAccent: { fontSize: 20, color: '#059669', fontWeight: '700' },
  
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 16 },
  itemsTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginTop: 8 },
  
  itemCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, elevation: 1 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  itemName: { fontSize: 16, fontWeight: '700', color: '#1F2937', flex: 1 },
  itemSubtotal: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginLeft: 16 },
  itemBarcode: { fontSize: 14, color: '#6B7280', marginBottom: 12 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemDetail: { fontSize: 15, color: '#374151', fontWeight: '500' },
  itemStock: { fontSize: 14, color: '#047857', fontWeight: '600', backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },

  footerCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 24, marginTop: 4, elevation: 1 },
});
