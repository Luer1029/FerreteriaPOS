import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { useAuth } from '../context/AuthContext';
import { getCustomerById, getCustomerSalesSummary, activateCustomer, deactivateCustomer } from '../database/customerRepository';
import { getCustomerCreditSummary } from '../database/customerCreditRepository';
import type { Customer } from '../types/customer';

type Props = NativeStackScreenProps<RootStackParamList, 'CustomerDetail'>;

interface SalesSummary {
  salesCount: number;
  totalSpent: number;
  lastPurchaseAt: string | null;
}

export function CustomerDetailScreen({ navigation, route }: Props) {
  const { customerId } = route.params;
  const { can, currentUser } = useAuth();
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [creditSummary, setCreditSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgress, setActionInProgress] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cust, sum, credSum] = await Promise.all([
        getCustomerById(customerId),
        getCustomerSalesSummary(customerId),
        getCustomerCreditSummary(customerId)
      ]);
      if (!cust) throw new Error('Cliente no encontrado');
      setCustomer(cust);
      setSummary(sum);
      setCreditSummary(credSum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar los datos del cliente');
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

  const handleToggleStatus = async () => {
    if (!customer || actionInProgress) return;
    setActionInProgress(true);
    try {
      if (customer.isActive) {
        await deactivateCustomer(customer.id);
      } else {
        await activateCustomer(customer.id);
      }
      await loadData();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Error al cambiar estado del cliente');
    } finally {
      setActionInProgress(false);
    }
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return 'Nunca';
    return new Date(isoString).toLocaleDateString('es-MX', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  if (loading && !customer) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (error || !customer) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>{error || 'Cliente no encontrado'}</Text>
        <Pressable style={styles.retryBtn} onPress={loadData}>
          <Text style={styles.retryBtnText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.mainCard}>
          <View style={styles.headerRow}>
            <Text style={styles.name}>{customer.name}</Text>
            <View style={[styles.statusTag, customer.isActive ? styles.statusActive : styles.statusInactive]}>
              <Text style={[styles.statusText, customer.isActive ? styles.statusTextActive : styles.statusTextInactive]}>
                {customer.isActive ? 'Activo' : 'Inactivo'}
              </Text>
            </View>
          </View>
          {customer.businessName ? <Text style={styles.businessName}>{customer.businessName}</Text> : null}
          
          <View style={styles.infoGrid}>
            <InfoItem label="Teléfono" value={customer.phone || '-'} />
            <InfoItem label="Correo" value={customer.email || '-'} />
            <InfoItem label="RFC" value={customer.taxId || '-'} />
            <InfoItem label="Dirección" value={customer.address || '-'} />
          </View>
          
          {customer.notes ? (
            <View style={styles.notesContainer}>
              <Text style={styles.notesLabel}>Notas:</Text>
              <Text style={styles.notesText}>{customer.notes}</Text>
            </View>
          ) : null}

          <View style={styles.datesRow}>
            <Text style={styles.dateText}>Registrado: {formatDate(customer.createdAt)}</Text>
            <Text style={styles.dateText}>Actualizado: {formatDate(customer.updatedAt)}</Text>
          </View>
        </View>

        {summary && (
          <View style={styles.statsCard}>
            <Text style={styles.statsTitle}>Resumen de Compras</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{summary.salesCount}</Text>
                <Text style={styles.statLabel}>Compras totales</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>${summary.totalSpent.toFixed(2)}</Text>
                <Text style={styles.statLabel}>Total gastado</Text>
              </View>
            </View>
            <Text style={styles.lastPurchase}>Última compra: {formatDate(summary.lastPurchaseAt)}</Text>
          </View>
        )}

        {creditSummary && (creditSummary.totalCreditSales > 0 || can('create_credit_sale')) && (
          <View style={[styles.statsCard, creditSummary.overdueAmount > 0 && styles.statsCardOverdue]}>
            <Text style={[styles.statsTitle, creditSummary.overdueAmount > 0 && styles.textOverdue]}>Crédito del Cliente</Text>
            <View style={styles.statsRow}>
              <View style={[styles.statBox, creditSummary.overdueAmount > 0 && styles.statBoxOverdue]}>
                <Text style={[styles.statValue, creditSummary.overdueAmount > 0 && styles.textOverdue]}>${creditSummary.totalPending.toFixed(2)}</Text>
                <Text style={[styles.statLabel, creditSummary.overdueAmount > 0 && styles.textOverdue]}>Saldo Pendiente</Text>
              </View>
              {creditSummary.overdueAmount > 0 && (
                <View style={[styles.statBox, styles.statBoxOverdue]}>
                  <Text style={[styles.statValue, styles.textOverdue]}>${creditSummary.overdueAmount.toFixed(2)}</Text>
                  <Text style={[styles.statLabel, styles.textOverdue]}>Vencido ({creditSummary.overdueSalesCount})</Text>
                </View>
              )}
            </View>
            
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
              {can('view_credit_accounts') && (
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: '#F3E8FF', borderColor: '#D8B4FE', borderWidth: 1 }]}
                  onPress={() => navigation.navigate('CustomerCredit', { customerId: customer.id })}
                >
                  <Text style={{ color: '#7E22CE', fontSize: 15, fontWeight: '600' }}>Cuenta del cliente</Text>
                </Pressable>
              )}
              {can('view_credit_accounts') && creditSummary.totalPaid > 0 && (
                <Pressable
                  style={[styles.actionBtn, { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7', borderWidth: 1 }]}
                  onPress={() => navigation.navigate('CustomerPayments', { customerId: customer.id })}
                >
                  <Text style={{ color: '#047857', fontSize: 15, fontWeight: '600' }}>Historial de abonos</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        <View style={styles.actionsGrid}>
          {can('manage_customers') && (
            <Pressable
              style={[styles.actionBtn, styles.editBtn]}
              onPress={() => navigation.navigate('EditCustomer', { customerId: customer.id })}
            >
              <Text style={styles.editBtnText}>Editar cliente</Text>
            </Pressable>
          )}

          <Pressable
            style={[styles.actionBtn, styles.salesBtn]}
            onPress={() => navigation.navigate('CustomerSales', { customerId: customer.id })}
          >
            <Text style={styles.salesBtnText}>Ver compras</Text>
          </Pressable>

          {can('manage_customers') && currentUser?.role === 'admin' && (
            <Pressable
              style={[styles.actionBtn, customer.isActive ? styles.deactivateBtn : styles.activateBtn]}
              onPress={handleToggleStatus}
              disabled={actionInProgress}
            >
              {actionInProgress ? (
                <ActivityIndicator color={customer.isActive ? '#FFFFFF' : '#16A34A'} size="small" />
              ) : (
                <Text style={customer.isActive ? styles.deactivateBtnText : styles.activateBtnText}>
                  {customer.isActive ? 'Desactivar' : 'Activar'}
                </Text>
              )}
            </Pressable>
          )}

          <Pressable
            style={[styles.actionBtn, styles.backBtn]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backBtnText}>Regresar</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoItem}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  center: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  scrollContent: { padding: 24, paddingBottom: 48, maxWidth: 800, alignSelf: 'center', width: '100%' },
  
  mainCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 3 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name: { fontSize: 28, fontWeight: '700', color: '#111827', flex: 1, marginRight: 16 },
  businessName: { fontSize: 18, color: '#4B5563', marginBottom: 24 },
  
  statusTag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  statusActive: { backgroundColor: '#DCFCE7' },
  statusInactive: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 14, fontWeight: '600' },
  statusTextActive: { color: '#166534' },
  statusTextInactive: { color: '#991B1B' },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginBottom: 24 },
  infoItem: { minWidth: '40%', flex: 1 },
  infoLabel: { fontSize: 14, color: '#6B7280', marginBottom: 4 },
  infoValue: { fontSize: 16, color: '#1F2937', fontWeight: '500' },

  notesContainer: { backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12, marginBottom: 24 },
  notesLabel: { fontSize: 14, fontWeight: '600', color: '#4B5563', marginBottom: 8 },
  notesText: { fontSize: 15, color: '#1F2937', lineHeight: 22 },

  datesRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 16 },
  dateText: { fontSize: 13, color: '#9CA3AF' },

  statsCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 3 },
  statsCardOverdue: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1 },
  statsTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 16, marginBottom: 16 },
  statBox: { flex: 1, backgroundColor: '#F3F4F6', borderRadius: 12, padding: 20, alignItems: 'center' },
  statBoxOverdue: { backgroundColor: '#FEE2E2' },
  statValue: { fontSize: 28, fontWeight: '700', color: '#2563EB', marginBottom: 8 },
  textOverdue: { color: '#B91C1C' },
  statLabel: { fontSize: 15, color: '#4B5563' },
  lastPurchase: { fontSize: 14, color: '#6B7280', textAlign: 'center' },

  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionBtn: { flex: 1, minWidth: '45%', paddingVertical: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  
  editBtn: { backgroundColor: '#FEF9C3', borderWidth: 1, borderColor: '#FEF08A' },
  editBtnText: { color: '#854D0E', fontSize: 16, fontWeight: '600' },
  
  salesBtn: { backgroundColor: '#DBEAFE', borderWidth: 1, borderColor: '#93C5FD' },
  salesBtnText: { color: '#1D4ED8', fontSize: 16, fontWeight: '600' },
  
  deactivateBtn: { backgroundColor: '#DC2626' },
  deactivateBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  
  activateBtn: { backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0' },
  activateBtnText: { color: '#16A34A', fontSize: 16, fontWeight: '600' },
  
  backBtn: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB' },
  backBtnText: { color: '#4B5563', fontSize: 16, fontWeight: '600' },

  errorText: { color: '#DC2626', fontSize: 18, marginBottom: 16 },
  retryBtn: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
