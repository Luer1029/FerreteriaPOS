import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getAllCashSessions, getCashSessionsByDateRange } from '../database/cashRegisterRepository';
import type { CashSession } from '../types/cashRegister';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CashHistory'>;
type FilterOption = 'today' | '7days' | 'month' | 'all';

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

export function CashHistoryScreen({ navigation }: Props) {
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterOption>('today');

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (filter === 'all') {
        const data = await getAllCashSessions();
        setSessions(data);
      } else {
        const now = new Date();
        let startDate = new Date();
        
        if (filter === 'today') {
          // startDate is already today
        } else if (filter === '7days') {
          startDate.setDate(now.getDate() - 7);
        } else if (filter === 'month') {
          startDate.setDate(1);
        }

        const startIso = startDate.toISOString();
        const endIso = now.toISOString();

        const data = await getCashSessionsByDateRange(startIso, endIso);
        setSessions(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el historial de cortes.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Historial de cortes</Text>

        <View style={styles.filtersContainer}>
          <FilterButton active={filter === 'today'} label="Hoy" onPress={() => setFilter('today')} />
          <FilterButton active={filter === '7days'} label="Últimos 7 días" onPress={() => setFilter('7days')} />
          <FilterButton active={filter === 'month'} label="Este mes" onPress={() => setFilter('month')} />
          <FilterButton active={filter === 'all'} label="Todas" onPress={() => setFilter('all')} />
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" />
          </View>
        ) : error ? (
          <View style={styles.centered}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadSessions()} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={sessions}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No se encontraron cortes de caja en este período.</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.folio}>{item.folio}</Text>
                    <Text style={styles.date}>Apertura: {formatDate(item.openedAt)}</Text>
                    {item.closedAt && (
                      <Text style={styles.date}>Cierre: {formatDate(item.closedAt)}</Text>
                    )}
                    {item.userName && (
                      <Text style={styles.date}>Cajero: {item.userName}</Text>
                    )}
                  </View>
                  <View style={[
                    styles.badge,
                    item.status === 'open' ? styles.badgeOpen : styles.badgeClosed
                  ]}>
                    <Text style={[
                      styles.badgeText,
                      item.status === 'open' ? styles.badgeTextOpen : styles.badgeTextClosed
                    ]}>
                      {item.status === 'open' ? 'En curso' : 'Cerrada'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.amountBox}>
                    <Text style={styles.amountLabel}>Fondo inicial</Text>
                    <Text style={styles.amountValue}>{formatCurrency(item.openingAmount)}</Text>
                  </View>
                  <View style={styles.amountBox}>
                    <Text style={styles.amountLabel}>Esperado</Text>
                    <Text style={styles.amountValue}>{formatCurrency(item.expectedCash)}</Text>
                  </View>
                  {item.status === 'closed' && (
                    <>
                      <View style={styles.amountBox}>
                        <Text style={styles.amountLabel}>Contado</Text>
                        <Text style={styles.amountValue}>{formatCurrency(item.countedCash ?? 0)}</Text>
                      </View>
                      <View style={styles.amountBox}>
                        <Text style={styles.amountLabel}>Diferencia</Text>
                        <Text style={[
                          styles.amountValue,
                          (item.difference ?? 0) > 0 ? styles.diffPositive : (item.difference ?? 0) < 0 ? styles.diffNegative : undefined
                        ]}>
                          {(item.difference ?? 0) > 0 ? '+' : ''}{formatCurrency(item.difference ?? 0)}
                        </Text>
                      </View>
                    </>
                  )}
                </View>

                <Pressable
                  onPress={() => navigation.navigate('CashSessionDetail', { cashSessionId: item.id })}
                  style={styles.detailButton}
                >
                  <Text style={styles.detailButtonText}>Ver detalle</Text>
                </Pressable>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

function FilterButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.filterButton, active && styles.filterButtonActive]}
    >
      <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  content: {
    flex: 1,
    padding: 24,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 20,
  },
  filtersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: '#2563EB',
  },
  filterText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4B5563',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingBottom: 40,
  },
  separator: {
    height: 16,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    fontSize: 16,
    color: '#6B7280',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  folio: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  date: {
    marginTop: 4,
    fontSize: 14,
    color: '#6B7280',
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
  cardBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 20,
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
  },
  amountBox: {
    flex: 1,
    minWidth: '20%',
  },
  amountLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  amountValue: {
    marginTop: 4,
    fontSize: 17,
    fontWeight: '700',
    color: '#1F2937',
  },
  diffPositive: {
    color: '#0369A1',
  },
  diffNegative: {
    color: '#B91C1C',
  },
  detailButton: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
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
