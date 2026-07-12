import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { useCashRegister } from '../context/CashRegisterContext';
import { getSaleById } from '../database/salesRepository';
import { createSaleReturn, getReturnableItemsForSale, getReturnsBySaleId } from '../database/saleReturnRepository';
import type { PaymentMethod, Sale } from '../types/sale';
import type { RefundMethod } from '../types/saleReturn';
import type { RootStackParamList } from '../types/navigation';
import type { ReturnableItem } from '../database/saleReturnRepository';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateSaleReturn'>;
const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };
const REFUND_LABELS: Record<RefundMethod, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };

export function CreateSaleReturnScreen({ route, navigation }: Props) {
  const { currentUser } = useAuth();
  const { refreshProducts } = useProducts();
  const { refreshCurrentSession } = useCashRegister();
  
  const [sale, setSale] = useState<Sale | null>(null);
  const [items, setItems] = useState<ReturnableItem[]>([]);
  const [totalRefunded, setTotalRefunded] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState<RefundMethod | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const saleId = route.params.saleId;
      const [loadedSale, loadedItems, loadedReturns] = await Promise.all([
        getSaleById(saleId),
        getReturnableItemsForSale(saleId),
        getReturnsBySaleId(saleId)
      ]);
      setSale(loadedSale);
      setItems(loadedItems);
      setTotalRefunded(loadedReturns.reduce((sum, r) => sum + r.totalRefund, 0));
      
      const initialQuantities: Record<string, number> = {};
      loadedItems.forEach(item => {
        initialQuantities[item.id] = 0;
      });
      setQuantities(initialQuantities);

      if (loadedSale?.paymentMethod === 'cash') {
        setRefundMethod('cash');
      }

    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'No fue posible cargar los datos de la venta.');
    } finally { setLoading(false); }
  }, [route.params.saleId]);

  useEffect(() => { void loadData(); }, [loadData]);

  const totalReturnable = sale ? sale.total - totalRefunded : 0;

  const currentRefund = useMemo(() => {
    let units = 0;
    let total = 0;
    let productsCount = 0;
    items.forEach(item => {
      const q = quantities[item.id] || 0;
      if (q > 0) {
        units += q;
        total += q * item.unitPrice;
        productsCount++;
      }
    });
    return { units, total, productsCount };
  }, [items, quantities]);

  const handleUpdateQuantity = (itemId: string, change: number) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    setQuantities(prev => {
      const current = prev[itemId] || 0;
      let next = current + change;
      if (next < 0) next = 0;
      if (next > item.availableQuantity) next = item.availableQuantity;
      return { ...prev, [itemId]: next };
    });
  };

  const handleReturnAll = () => {
    const allQuantities: Record<string, number> = {};
    items.forEach(item => {
      allQuantities[item.id] = item.availableQuantity;
    });
    setQuantities(allQuantities);
  };

  const confirmReturn = () => {
    if (!currentUser) return;
    if (currentRefund.units === 0) {
      Alert.alert('Vacio', 'Debes seleccionar al menos un artículo para devolver.');
      return;
    }
    if (!refundMethod) {
      Alert.alert('Falta información', 'Debes seleccionar un método de reembolso.');
      return;
    }
    if (!reason.trim()) {
      Alert.alert('Falta información', 'Debes proporcionar un motivo de devolución.');
      return;
    }

    Alert.alert(
      '¿Deseas registrar esta devolución?',
      `Total a reembolsar: $${currentRefund.total.toFixed(2)}\nUnidades: ${currentRefund.units}\nMétodo: ${REFUND_LABELS[refundMethod]}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', style: 'destructive', onPress: () => { void processReturn(); } }
      ]
    );
  };

  const processReturn = async () => {
    if (!currentUser || !sale || !refundMethod || saving) return;
    
    setSaving(true);
    try {
      const returnItems = items
        .filter(i => (quantities[i.id] || 0) > 0)
        .map(i => ({ saleItemId: i.id, quantity: quantities[i.id] }));

      await createSaleReturn({
        saleId: sale.id,
        items: returnItems,
        refundMethod,
        reason: reason.trim(),
        userId: currentUser.id
      }, currentUser.name);

      void refreshProducts();
      void refreshCurrentSession();

      Alert.alert('Devolución exitosa', `Se registró la devolución correctamente.\nTotal reembolsado: $${currentRefund.total.toFixed(2)}`, [
        { text: 'Aceptar', onPress: () => navigation.goBack() }
      ]);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible registrar la devolución.');
      setSaving(false);
    }
  };

  if (loading) return <StatusView loading message="Cargando artículos..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadData(); }} />;
  if (!sale) return <StatusView message="Venta no encontrada" />;

  const allowedRefundMethods: RefundMethod[] = sale.paymentMethod === 'cash' ? ['cash'] : ['cash', sale.paymentMethod as RefundMethod];

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={i => i.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Registrar devolución</Text>
            <Text style={styles.detailText}>Venta: {sale.folio}</Text>
            <Text style={styles.detailText}>Método original: {PAYMENT_LABELS[sale.paymentMethod]}</Text>
            <Text style={styles.detailText}>Total original: ${sale.total.toFixed(2)}</Text>
            <Text style={styles.detailText}>Saldo máximo reembolsable: ${totalReturnable.toFixed(2)}</Text>
            <View style={styles.buttonRow}>
              <Pressable accessibilityRole="button" onPress={handleReturnAll} style={styles.returnAllBtn}>
                <Text style={styles.returnAllBtnText}>Devolver todo</Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.itemCard, item.availableQuantity === 0 && styles.itemCardDisabled]}>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.productName}</Text>
              <Text style={styles.itemDetail}>Cód: {item.barcode}</Text>
              <Text style={styles.itemDetail}>Precio: ${item.unitPrice.toFixed(2)}</Text>
              <Text style={styles.itemDetail}>Cant. vendida: {item.quantity} | Devuelta: {item.returnedQuantity}</Text>
              <Text style={[styles.itemDetail, { color: '#059669', fontWeight: '700' }]}>Disponible: {item.availableQuantity}</Text>
            </View>
            <View style={styles.quantityControls}>
              <Pressable 
                accessibilityRole="button" 
                disabled={item.availableQuantity === 0 || (quantities[item.id] || 0) === 0} 
                onPress={() => handleUpdateQuantity(item.id, -1)} 
                style={[styles.qtyBtn, ((quantities[item.id] || 0) === 0) && styles.qtyBtnDisabled]}
              >
                <Text style={styles.qtyBtnText}>-</Text>
              </Pressable>
              <Text style={styles.qtyValue}>{quantities[item.id] || 0}</Text>
              <Pressable 
                accessibilityRole="button" 
                disabled={item.availableQuantity === 0 || (quantities[item.id] || 0) === item.availableQuantity} 
                onPress={() => handleUpdateQuantity(item.id, 1)} 
                style={[styles.qtyBtn, ((quantities[item.id] || 0) === item.availableQuantity) && styles.qtyBtnDisabled]}
              >
                <Text style={styles.qtyBtnText}>+</Text>
              </Pressable>
            </View>
          </View>
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            <Text style={styles.sectionTitle}>Método de reembolso</Text>
            <View style={styles.methodRow}>
              {allowedRefundMethods.map(m => (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  onPress={() => setRefundMethod(m)}
                  style={[styles.methodBtn, refundMethod === m && styles.methodBtnActive]}
                >
                  <Text style={[styles.methodBtnText, refundMethod === m && styles.methodBtnTextActive]}>{REFUND_LABELS[m]}</Text>
                </Pressable>
              ))}
            </View>
            
            <Text style={styles.sectionTitle}>Motivo de devolución</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Ej. Producto defectuoso, error en venta..."
              value={reason}
              onChangeText={setReason}
              multiline
            />

            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Productos diferentes</Text><Text style={styles.summaryValue}>{currentRefund.productsCount}</Text></View>
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Unidades a devolver</Text><Text style={styles.summaryValue}>{currentRefund.units}</Text></View>
              <View style={styles.summaryRow}><Text style={styles.summaryTotalLabel}>Total a reembolsar</Text><Text style={styles.summaryTotalValue}>${currentRefund.total.toFixed(2)}</Text></View>
            </View>

            <View style={styles.actionButtons}>
              <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={saving || currentRefund.units === 0} onPress={confirmReturn} style={[styles.confirmBtn, (saving || currentRefund.units === 0) && styles.disabledBtn]}>
                {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.confirmBtnText}>Confirmar devolución</Text>}
              </Pressable>
            </View>
          </View>
        }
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
  container: { flex: 1, backgroundColor: '#EEF0F3', paddingHorizontal: 32 },
  listContent: { paddingVertical: 32, paddingBottom: 60, width: '100%', maxWidth: 900, alignSelf: 'center' },
  header: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', color: '#1F2937', marginBottom: 12 },
  detailText: { fontSize: 16, color: '#4B5563', marginBottom: 4 },
  buttonRow: { flexDirection: 'row', marginTop: 16 },
  returnAllBtn: { backgroundColor: '#F3F4F6', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB' },
  returnAllBtnText: { color: '#374151', fontWeight: '600', fontSize: 15 },
  separator: { height: 12 },
  itemCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
  itemCardDisabled: { opacity: 0.6 },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  itemDetail: { fontSize: 15, color: '#6B7280', marginTop: 4 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F9FAFB', padding: 8, borderRadius: 10 },
  qtyBtn: { width: 44, height: 44, backgroundColor: '#E5E7EB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  qtyBtnDisabled: { opacity: 0.5 },
  qtyBtnText: { fontSize: 22, fontWeight: '700', color: '#374151' },
  qtyValue: { fontSize: 20, fontWeight: '700', minWidth: 32, textAlign: 'center' },
  footer: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, marginTop: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 12, marginTop: 8 },
  methodRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  methodBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#F9FAFB' },
  methodBtnActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  methodBtnText: { fontSize: 16, fontWeight: '600', color: '#4B5563' },
  methodBtnTextActive: { color: '#2563EB' },
  reasonInput: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, backgroundColor: '#F9FAFB', minHeight: 80, padding: 16, fontSize: 16, textAlignVertical: 'top', marginBottom: 24 },
  summaryBox: { backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12, marginBottom: 24 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  summaryLabel: { fontSize: 16, color: '#4B5563' },
  summaryValue: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  summaryTotalLabel: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginTop: 8 },
  summaryTotalValue: { fontSize: 24, fontWeight: '700', color: '#B91C1C', marginTop: 8 },
  actionButtons: { flexDirection: 'row', gap: 16 },
  cancelBtn: { flex: 1, paddingVertical: 16, alignItems: 'center', borderRadius: 12, backgroundColor: '#F3F4F6' },
  cancelBtnText: { fontSize: 18, fontWeight: '600', color: '#4B5563' },
  confirmBtn: { flex: 2, paddingVertical: 16, alignItems: 'center', borderRadius: 12, backgroundColor: '#DC2626' },
  confirmBtnText: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  disabledBtn: { opacity: 0.6 },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 14, color: '#4B5563', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#2563EB' },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
