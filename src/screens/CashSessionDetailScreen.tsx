import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getCashSessionById, getCashSessionSummary, getCashMovementsBySession } from '../database/cashRegisterRepository';
import type { CashMovement, CashSession } from '../types/cashRegister';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CashSessionDetail'>;

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CashSessionDetailScreen({ route }: Props) {
  const { cashSessionId } = route.params;

  const [session, setSession] = useState<CashSession | null>(null);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let sessionData = await getCashSessionById(cashSessionId);
      if (!sessionData) {
        throw new Error('No se encontró el corte de caja.');
      }

      // If open, recalculate in real-time
      if (sessionData.status === 'open') {
        const summary = await getCashSessionSummary(cashSessionId);
        sessionData = {
          ...sessionData,
          expectedCash: summary.expectedCash,
          totalCashSales: summary.cashSalesTotal,
          totalCardSales: summary.cardSalesTotal,
          totalTransferSales: summary.transferSalesTotal,
          totalOtherIncome: summary.otherIncome,
          totalExpenses: summary.expenses,
        };
      }
      setSession(sessionData);

      const movementsData = await getCashMovementsBySession(cashSessionId);
      setMovements(movementsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar los detalles del corte.');
    } finally {
      setLoading(false);
    }
  }, [cashSessionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading || !session) {
    return (
      <View style={styles.centered}>
        {loading ? (
          <ActivityIndicator size="large" />
        ) : (
          <>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadData()} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const renderMovementItem = ({ item }: { item: CashMovement }) => (
    <View style={styles.movementCard}>
      <View style={styles.movementHeader}>
        <View style={[
          styles.badge,
          item.movementType === 'income' ? styles.badgeIncome : styles.badgeExpense
        ]}>
          <Text style={[
            styles.badgeText,
            item.movementType === 'income' ? styles.badgeTextIncome : styles.badgeTextExpense
          ]}>
            {item.movementType === 'income' ? 'Ingreso' : 'Gasto'}
          </Text>
        </View>
        <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
      </View>
      <View style={styles.movementBody}>
        <View style={styles.reasonContainer}>
          <Text style={styles.reason}>{item.reason}</Text>
          {item.userName && <Text style={styles.movementUser}>Por: {item.userName}</Text>}
        </View>
        <Text style={[
          styles.amount,
          item.movementType === 'income' ? styles.amountIncome : styles.amountExpense
        ]}>
          {item.movementType === 'income' ? '+' : '-'}{formatCurrency(item.amount)}
        </Text>
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.content}>
        
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Detalle de corte</Text>
              <Text style={styles.folio}>{session.folio}</Text>
            </View>
            <View style={[
              styles.badge,
              session.status === 'open' ? styles.badgeOpen : styles.badgeClosed
            ]}>
              <Text style={[
                styles.badgeText,
                session.status === 'open' ? styles.badgeTextOpen : styles.badgeTextClosed
              ]}>
                {session.status === 'open' ? 'En curso' : 'Cerrada'}
              </Text>
            </View>
          </View>
          
          <View style={styles.datesContainer}>
            <Text style={styles.dateText}>Apertura: {formatDate(session.openedAt)}</Text>
            {session.closedAt && (
              <Text style={styles.dateText}>Cierre: {formatDate(session.closedAt)}</Text>
            )}
            {session.userName && (
              <Text style={styles.dateText}>Cajero: {session.userName}</Text>
            )}
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Fondo inicial</Text>
              <Text style={styles.summaryValue}>{formatCurrency(session.openingAmount)}</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Ingresos manuales</Text>
              <Text style={styles.summaryValue}>{formatCurrency(session.totalOtherIncome)}</Text>
            </View>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>Gastos manuales</Text>
              <Text style={styles.summaryValue}>{formatCurrency(session.totalExpenses)}</Text>
            </View>
            <View style={styles.summaryBoxHighlighted}>
              <Text style={styles.summaryLabelHighlighted}>Efectivo esperado</Text>
              <Text style={styles.summaryValueHighlighted}>{formatCurrency(session.expectedCash)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Ventas del turno</Text>
          <View style={styles.salesGrid}>
            <View style={styles.salesBox}>
              <Text style={styles.salesLabel}>Efectivo</Text>
              <Text style={styles.salesValue}>{formatCurrency(session.totalCashSales)}</Text>
            </View>
            <View style={styles.salesBox}>
              <Text style={styles.salesLabel}>Tarjeta</Text>
              <Text style={styles.salesValue}>{formatCurrency(session.totalCardSales)}</Text>
            </View>
            <View style={styles.salesBox}>
              <Text style={styles.salesLabel}>Transferencia</Text>
              <Text style={styles.salesValue}>{formatCurrency(session.totalTransferSales)}</Text>
            </View>
          </View>

          {session.status === 'closed' && (
            <View style={styles.closingSection}>
              <Text style={styles.sectionTitle}>Corte final</Text>
              <View style={styles.closingRow}>
                <Text style={styles.closingLabel}>Efectivo contado:</Text>
                <Text style={styles.closingValue}>{formatCurrency(session.countedCash ?? 0)}</Text>
              </View>
              <View style={styles.closingRow}>
                <Text style={styles.closingLabel}>Diferencia:</Text>
                <Text style={[
                  styles.closingDifference,
                  (session.difference ?? 0) > 0 ? styles.diffPositive : (session.difference ?? 0) < 0 ? styles.diffNegative : undefined
                ]}>
                  {(session.difference ?? 0) > 0 ? '+' : ''}{formatCurrency(session.difference ?? 0)}
                </Text>
              </View>
            </View>
          )}

          {session.notes ? (
            <View style={styles.notesSection}>
              <Text style={styles.sectionTitle}>Notas</Text>
              <Text style={styles.notesText}>{session.notes}</Text>
            </View>
          ) : null}

        </View>

        <Text style={styles.movementsTitle}>Movimientos de efectivo ({movements.length})</Text>
        <FlatList
          data={movements}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
          }
          renderItem={renderMovementItem}
        />

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
  },
  content: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
    marginBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1F2937',
  },
  folio: {
    marginTop: 4,
    fontSize: 16,
    color: '#6B7280',
  },
  datesContainer: {
    marginTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  dateText: {
    fontSize: 15,
    color: '#4B5563',
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeOpen: {
    backgroundColor: '#ECFDF5',
  },
  badgeClosed: {
    backgroundColor: '#F3F4F6',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  badgeTextOpen: {
    color: '#047857',
  },
  badgeTextClosed: {
    color: '#4B5563',
  },
  summaryGrid: {
    marginTop: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryBox: {
    width: '48%',
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryBoxHighlighted: {
    width: '48%',
    backgroundColor: '#EFF6FF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  summaryLabelHighlighted: {
    fontSize: 14,
    color: '#1D4ED8',
    fontWeight: '600',
  },
  summaryValue: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  summaryValueHighlighted: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
    marginTop: 24,
    marginBottom: 16,
  },
  salesGrid: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  salesBox: {
    flex: 1,
  },
  salesLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  salesValue: {
    marginTop: 4,
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
  },
  closingSection: {
    marginTop: 24,
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
  },
  closingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  closingLabel: {
    fontSize: 16,
    color: '#374151',
  },
  closingValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  closingDifference: {
    fontSize: 18,
    fontWeight: '700',
  },
  diffPositive: {
    color: '#0369A1',
  },
  diffNegative: {
    color: '#B91C1C',
  },
  notesSection: {
    marginTop: 24,
  },
  notesText: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 22,
  },
  movementsTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  movementCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  movementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badgeIncome: {
    backgroundColor: '#ECFDF5',
  },
  badgeExpense: {
    backgroundColor: '#FEF2F2',
  },
  badgeTextIncome: {
    color: '#059669',
  },
  badgeTextExpense: {
    color: '#DC2626',
  },
  date: {
    fontSize: 14,
    color: '#6B7280',
  },
  movementBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reasonContainer: {
    flex: 1,
    marginRight: 16,
  },
  reason: {
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
  },
  movementUser: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  amount: {
    fontSize: 19,
    fontWeight: '700',
  },
  amountIncome: {
    color: '#059669',
  },
  amountExpense: {
    color: '#DC2626',
  },
  separator: {
    height: 12,
  },
  emptyText: {
    marginTop: 20,
    textAlign: 'center',
    fontSize: 16,
    color: '#6B7280',
  },
  errorText: {
    fontSize: 16,
    color: '#B91C1C',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
