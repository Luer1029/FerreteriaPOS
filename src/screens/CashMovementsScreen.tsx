import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getCashMovementsBySession } from '../database/cashRegisterRepository';
import type { CashMovement } from '../types/cashRegister';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CashMovements'>;

type FilterType = 'all' | 'income' | 'expense';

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

export function CashMovementsScreen({ route }: Props) {
  const { cashSessionId } = route.params;
  
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>('all');

  const loadMovements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCashMovementsBySession(cashSessionId);
      setMovements(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar movimientos.');
    } finally {
      setLoading(false);
    }
  }, [cashSessionId]);

  useEffect(() => {
    void loadMovements();
  }, [loadMovements]);

  const filteredMovements = useMemo(() => {
    if (filter === 'all') return movements;
    return movements.filter(m => m.movementType === filter);
  }, [movements, filter]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable onPress={() => void loadMovements()} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Movimientos del turno</Text>

        <View style={styles.filtersContainer}>
          <FilterButton
            active={filter === 'all'}
            label="Todos"
            onPress={() => setFilter('all')}
          />
          <FilterButton
            active={filter === 'income'}
            label="Ingresos"
            onPress={() => setFilter('income')}
          />
          <FilterButton
            active={filter === 'expense'}
            label="Gastos"
            onPress={() => setFilter('expense')}
          />
        </View>

        <FlatList
          data={filteredMovements}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No hay movimientos registrados.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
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
              
              <View style={styles.cardBody}>
                <Text style={styles.reason}>{item.reason}</Text>
                <Text style={[
                  styles.amount,
                  item.movementType === 'income' ? styles.amountIncome : styles.amountExpense
                ]}>
                  {item.movementType === 'income' ? '+' : '-'}{formatCurrency(item.amount)}
                </Text>
              </View>
            </View>
          )}
        />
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
    maxWidth: 800,
    alignSelf: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 20,
  },
  filtersContainer: {
    flexDirection: 'row',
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
    height: 12,
  },
  emptyText: {
    marginTop: 40,
    textAlign: 'center',
    fontSize: 16,
    color: '#6B7280',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeIncome: {
    backgroundColor: '#ECFDF5',
  },
  badgeExpense: {
    backgroundColor: '#FEF2F2',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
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
  cardBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reason: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1F2937',
    marginRight: 16,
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
