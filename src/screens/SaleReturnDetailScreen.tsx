import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { getSaleReturnById, getSaleReturnItemsByReturnId } from '../database/saleReturnRepository';
import type { RefundMethod, SaleReturn, SaleReturnItem } from '../types/saleReturn';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'SaleReturnDetail'>;

const REFUND_LABELS: Record<RefundMethod, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };

export function SaleReturnDetailScreen({ route, navigation }: Props) {
  const [saleReturn, setSaleReturn] = useState<SaleReturn | null>(null);
  const [items, setItems] = useState<SaleReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const returnId = route.params.returnId;
      const [loadedReturn, loadedItems] = await Promise.all([
        getSaleReturnById(returnId),
        getSaleReturnItemsByReturnId(returnId)
      ]);
      setSaleReturn(loadedReturn);
      setItems(loadedItems);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'No fue posible cargar el detalle de la devolución.');
    } finally { setLoading(false); }
  }, [route.params.returnId]);

  useEffect(() => { void loadDetail(); }, [loadDetail]);

  if (loading) return <StatusView loading message="Cargando detalle..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadDetail(); }} />;
  if (!saleReturn) return <StatusView message="Devolución no encontrada" onRetry={() => { void loadDetail(); }} />;

  const units = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>{saleReturn.folio}</Text>
            <Text style={styles.detailText}>Venta original: {saleReturn.saleFolio}</Text>
            <Text style={styles.detailText}>Fecha: {new Date(saleReturn.createdAt).toLocaleString('es-MX')}</Text>
            <Text style={styles.detailText}>Usuario: {saleReturn.userName}</Text>
            <Text style={styles.detailText}>Motivo: {saleReturn.reason}</Text>
            <View style={styles.totalsBox}>
              <SummaryRow label="Unidades devueltas" value={units.toString()} />
              <SummaryRow label="Método de reembolso" value={REFUND_LABELS[saleReturn.refundMethod]} />
              <SummaryRow label="Total reembolsado" value={`$${saleReturn.totalRefund.toFixed(2)}`} emphasized />
            </View>
            <Pressable
              style={styles.viewSaleBtn}
              onPress={() => navigation.navigate('SaleDetail', { saleId: saleReturn.saleId })}
            >
              <Text style={styles.viewSaleBtnText}>Ver venta original</Text>
            </Pressable>
            <Text style={styles.sectionTitle}>Artículos devueltos</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.productName}</Text>
              <Text style={styles.itemDetail}>Código: {item.barcode}</Text>
              <Text style={styles.itemDetail}>Precio reembolsado: ${item.unitPrice.toFixed(2)}</Text>
              <Text style={styles.itemDetail}>Stock anterior: {item.previousStock} | Stock nuevo: {item.newStock}</Text>
            </View>
            <View style={styles.itemValues}>
              <Text style={styles.quantity}>Cant: {item.quantity}</Text>
              <Text style={styles.itemSubtotal}>${item.subtotal.toFixed(2)}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

function SummaryRow({ emphasized = false, label, value }: { emphasized?: boolean; label: string; value: string }) { 
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, emphasized && styles.emphasized]}>{label}</Text>
      <Text style={[styles.summaryValue, emphasized && styles.emphasized]}>{value}</Text>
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
  container: { flex: 1, backgroundColor: '#EEF0F3', paddingHorizontal: 32 },
  listContent: { paddingVertical: 32, paddingBottom: 60, width: '100%', maxWidth: 900, alignSelf: 'center' },
  header: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, marginBottom: 20 },
  title: { fontSize: 32, fontWeight: '700', color: '#B91C1C', marginBottom: 12 },
  detailText: { fontSize: 17, color: '#4B5563', marginBottom: 6 },
  totalsBox: { backgroundColor: '#FEF2F2', padding: 16, borderRadius: 12, marginTop: 16, marginBottom: 20 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontSize: 16, color: '#4B5563' },
  summaryValue: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  emphasized: { fontSize: 20, fontWeight: '700', color: '#B91C1C' },
  viewSaleBtn: { backgroundColor: '#F3F4F6', paddingVertical: 14, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB' },
  viewSaleBtnText: { fontSize: 16, fontWeight: '600', color: '#374151' },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#1F2937', marginTop: 24 },
  separator: { height: 12 },
  itemCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  itemDetail: { fontSize: 15, color: '#6B7280', marginTop: 4 },
  itemValues: { alignItems: 'flex-end', gap: 8 },
  quantity: { fontSize: 16, fontWeight: '600', color: '#374151' },
  itemSubtotal: { fontSize: 20, fontWeight: '700', color: '#B91C1C' },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 14, color: '#4B5563', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#2563EB' },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
