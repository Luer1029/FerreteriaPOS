import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { getTicketData, printSaleTicket, shareSaleTicketPdf } from '../services/ticketService';
import type { TicketData } from '../types/ticket';
import type { RootStackParamList } from '../types/navigation';
import { formatQuantity } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, 'TicketPreview'>;

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
};

export function TicketPreviewScreen({ route, navigation }: Props) {
  const { can } = useAuth();
  const [data, setData] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ticketData = await getTicketData(route.params.saleId);
      setData(ticketData);
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : 'Error al cargar el ticket.');
    } finally {
      setLoading(false);
    }
  }, [route.params.saleId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePrint = async () => {
    if (!data || actionInProgress) return;
    setActionInProgress(true);
    try {
      await printSaleTicket(data.sale.id);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible abrir el servicio de impresión.');
    } finally {
      setActionInProgress(false);
    }
  };

  const handleShare = async () => {
    if (!data || actionInProgress) return;
    setActionInProgress(true);
    try {
      await shareSaleTicketPdf(data.sale.id);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible compartir el archivo.');
    } finally {
      setActionInProgress(false);
    }
  };

  if (loading) return <StatusView loading message="Cargando ticket..." />;
  if (error) return <StatusView message={error} onRetry={() => { void loadData(); }} />;
  if (!data) return <StatusView message="Venta no encontrada" />;

  const currencySymbol = data.store.currency === 'MXN' || data.store.currency === 'USD' ? '$' : '';

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Aspecto visual nativo de ticket */}
        <View style={styles.ticketPaper}>
          <View style={styles.header}>
            <Text style={styles.businessName}>{data.store.businessName}</Text>
            {data.store.ownerName ? <Text style={styles.storeInfo}>Propietario: {data.store.ownerName}</Text> : null}
            {data.store.address ? <Text style={styles.storeInfo}>{data.store.address}</Text> : null}
            {data.store.phone ? <Text style={styles.storeInfo}>Tel: {data.store.phone}</Text> : null}
            {data.store.taxId ? <Text style={styles.storeInfo}>RFC: {data.store.taxId}</Text> : null}
          </View>

          <View style={styles.divider} />

          <View style={styles.saleInfo}>
            <Text style={styles.saleInfoLabel}>TICKET DE VENTA</Text>
            <Text style={styles.saleInfoText}>Folio: {data.sale.folio}</Text>
            <Text style={styles.saleInfoText}>
              Fecha: {new Date(data.sale.createdAt).toLocaleString('es-MX', {
                day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
              })}
            </Text>
            <Text style={styles.saleInfoText}>Atendió: {data.sale.userName}</Text>
            <Text style={styles.saleInfoText}>Método: {PAYMENT_LABELS[data.sale.paymentMethod] || data.sale.paymentMethod}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.items}>
            {data.items.map((item, index) => (
              <View key={index} style={styles.itemRow}>
                <Text style={styles.itemName}>{formatQuantity(item.quantity, item.unitCode)} x {item.name}</Text>
                <View style={styles.itemDetails}>
                  <Text style={styles.itemPrice}>{currencySymbol}{item.unitPrice.toFixed(2)} c/u</Text>
                  <Text style={styles.itemSubtotal}>{currencySymbol}{item.subtotal.toFixed(2)}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.divider} />

          <View style={styles.totals}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal:</Text>
              <Text style={styles.totalValue}>{currencySymbol}{data.sale.subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.totalRowBold}>
              <Text style={styles.totalLabelBold}>Total{data.returns.totalReturned > 0 ? ' Original' : ''}:</Text>
              <Text style={styles.totalValueBold}>{currencySymbol}{data.sale.total.toFixed(2)}</Text>
            </View>

            {data.returns.totalReturned > 0 && (
              <>
                <View style={[styles.totalRow, { marginTop: 4 }]}>
                  <Text style={[styles.totalLabel, { color: '#DC2626' }]}>Devuelto:</Text>
                  <Text style={[styles.totalValue, { color: '#DC2626' }]}>-{currencySymbol}{data.returns.totalReturned.toFixed(2)}</Text>
                </View>
                <View style={[styles.totalRowBold, { marginTop: 4 }]}>
                  <Text style={styles.totalLabelBold}>Total Neto:</Text>
                  <Text style={styles.totalValueBold}>{currencySymbol}{data.returns.netTotal.toFixed(2)}</Text>
                </View>
              </>
            )}
          </View>

          <View style={styles.paymentInfo}>
            {data.sale.paymentMethod === 'cash' ? (
              <>
                <View style={styles.totalRow}>
                  <Text style={styles.paymentLabel}>Efectivo recibido:</Text>
                  <Text style={styles.paymentValue}>{currencySymbol}{(data.sale.amountReceived || 0).toFixed(2)}</Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.paymentLabel}>Cambio:</Text>
                  <Text style={styles.paymentValue}>{currencySymbol}{(data.sale.changeAmount || 0).toFixed(2)}</Text>
                </View>
              </>
            ) : (
              <View style={styles.totalRow}>
                <Text style={styles.paymentLabel}>Pagado con:</Text>
                <Text style={styles.paymentValue}>{PAYMENT_LABELS[data.sale.paymentMethod] || data.sale.paymentMethod}</Text>
              </View>
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.footer}>
            {data.store.ticketMessage ? <Text style={styles.footerText}>{data.store.ticketMessage}</Text> : null}
            {!data.store.ticketMessage?.toLowerCase().includes('gracias') ? <Text style={styles.footerText}>¡Gracias por su compra!</Text> : null}
          </View>
        </View>

        {/* Acciones */}
        <View style={styles.actionsContainer}>
          {can('share_sale_ticket') && (
            <Pressable
              accessibilityRole="button"
              disabled={actionInProgress}
              onPress={handleShare}
              style={[styles.actionBtn, styles.shareBtn, actionInProgress && styles.disabledBtn]}
            >
              {actionInProgress ? <ActivityIndicator color="#1D4ED8" /> : <Text style={styles.shareBtnText}>Compartir PDF</Text>}
            </Pressable>
          )}

          {can('print_sale_ticket') && (
            <Pressable
              accessibilityRole="button"
              disabled={actionInProgress}
              onPress={handlePrint}
              style={[styles.actionBtn, styles.printBtn, actionInProgress && styles.disabledBtn]}
            >
              {actionInProgress ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.printBtnText}>Imprimir</Text>}
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={actionInProgress}
            onPress={() => navigation.goBack()}
            style={[styles.actionBtn, styles.backBtn, actionInProgress && styles.disabledBtn]}
          >
            <Text style={styles.backBtnText}>Regresar</Text>
          </Pressable>
        </View>
      </ScrollView>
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
  scrollContent: { padding: 24, alignItems: 'center', paddingBottom: 60 },
  
  ticketPaper: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 400,
    padding: 24,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    marginBottom: 32,
  },
  
  header: { alignItems: 'center', marginBottom: 16 },
  businessName: { fontSize: 22, fontWeight: '700', color: '#000', marginBottom: 8, textAlign: 'center' },
  storeInfo: { fontSize: 13, color: '#000', marginBottom: 4, textAlign: 'center' },
  
  divider: { borderBottomWidth: 1, borderBottomColor: '#000', borderStyle: 'dashed', marginVertical: 16 },
  
  saleInfo: { marginBottom: 8 },
  saleInfoLabel: { fontWeight: '700', fontSize: 14, color: '#000', marginBottom: 8 },
  saleInfoText: { fontSize: 13, color: '#000', marginBottom: 4 },
  
  items: { marginBottom: 8 },
  itemRow: { marginBottom: 12 },
  itemName: { fontSize: 14, fontWeight: '700', color: '#000', marginBottom: 4 },
  itemDetails: { flexDirection: 'row', justifyContent: 'space-between' },
  itemPrice: { fontSize: 13, color: '#000' },
  itemSubtotal: { fontSize: 13, color: '#000' },
  
  totals: { marginTop: 8 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  totalRowBold: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, marginTop: 4 },
  totalLabel: { fontSize: 14, color: '#000' },
  totalValue: { fontSize: 14, color: '#000' },
  totalLabelBold: { fontSize: 16, fontWeight: '700', color: '#000' },
  totalValueBold: { fontSize: 16, fontWeight: '700', color: '#000' },
  
  paymentInfo: { marginTop: 16 },
  paymentLabel: { fontSize: 13, color: '#000' },
  paymentValue: { fontSize: 13, color: '#000' },
  
  footer: { alignItems: 'center', marginTop: 16 },
  footerText: { fontSize: 13, color: '#000', textAlign: 'center', marginBottom: 4 },
  
  actionsContainer: { width: '100%', maxWidth: 400, gap: 12 },
  actionBtn: { paddingVertical: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  disabledBtn: { opacity: 0.6 },
  
  shareBtn: { backgroundColor: '#DBEAFE', borderWidth: 1, borderColor: '#93C5FD' },
  shareBtnText: { color: '#1D4ED8', fontSize: 16, fontWeight: '700' },
  
  printBtn: { backgroundColor: '#2563EB' },
  printBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  
  backBtn: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB' },
  backBtnText: { color: '#4B5563', fontSize: 16, fontWeight: '600' },

  status: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 14, color: '#4B5563', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#2563EB' },
  retryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
