import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useCashRegister } from '../context/CashRegisterContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CashRegister'>;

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

export function CashRegisterScreen({ navigation }: Props) {
  const { currentSession, loading, error, openSession, refreshCurrentSession } = useCashRegister();

  const [openingAmountStr, setOpeningAmountStr] = useState('');
  const [openingNotes, setOpeningNotes] = useState('');
  const [opening, setOpening] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleOpenSession = async () => {
    if (opening) return;
    setLocalError(null);

    const amount = Number(openingAmountStr.replace(',', '.'));
    if (!openingAmountStr.trim() || !Number.isFinite(amount) || amount < 0) {
      setLocalError('Ingresa un fondo inicial numérico válido (mayor o igual a 0).');
      return;
    }

    setOpening(true);
    try {
      await openSession(amount, openingNotes.trim());
      setOpeningAmountStr('');
      setOpeningNotes('');
      Alert.alert('Éxito', 'Caja abierta correctamente');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Error al abrir caja');
    } finally {
      setOpening(false);
    }
  };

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
        <Pressable onPress={() => void refreshCurrentSession()} style={styles.retryButton}>
          <Text style={styles.buttonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={80}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {!currentSession ? (
          <View style={styles.card}>
            <Text style={styles.title}>Caja</Text>
            <View style={styles.statusBadgeClosed}>
              <Text style={styles.statusBadgeClosedText}>Caja cerrada</Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Fondo inicial</Text>
              <TextInput
                accessibilityLabel="Fondo inicial"
                keyboardType="decimal-pad"
                onChangeText={setOpeningAmountStr}
                placeholder="0.00"
                placeholderTextColor="#6B7280"
                style={styles.input}
                value={openingAmountStr}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Notas (opcional)</Text>
              <TextInput
                accessibilityLabel="Notas"
                onChangeText={setOpeningNotes}
                placeholder="Observaciones de apertura..."
                placeholderTextColor="#6B7280"
                style={styles.inputArea}
                value={openingNotes}
                multiline
                numberOfLines={3}
              />
            </View>

            {localError && <Text style={styles.errorText}>{localError}</Text>}

            <Pressable
              disabled={opening}
              onPress={handleOpenSession}
              style={[styles.primaryButton, opening && styles.disabled]}
            >
              {opening ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Abrir caja</Text>}
            </Pressable>
            
            <Pressable
              onPress={() => navigation.navigate('CashHistory')}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Historial de cortes</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.title}>Caja abierta</Text>
                <Text style={styles.folio}>{currentSession.folio}</Text>
              </View>
              <View style={styles.statusBadgeOpen}>
                <Text style={styles.statusBadgeOpenText}>En curso</Text>
              </View>
            </View>
            <Text style={styles.dateText}>Apertura: {formatDate(currentSession.openedAt)}</Text>

            <View style={styles.summaryGrid}>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Fondo inicial</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.openingAmount)}</Text>
              </View>
              <View style={styles.summaryBoxHighlighted}>
                <Text style={styles.summaryLabelHighlighted}>Efectivo esperado</Text>
                <Text style={styles.summaryValueHighlighted}>{formatCurrency(currentSession.expectedCash)}</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Ventas en efectivo</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.totalCashSales)}</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Ventas con tarjeta</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.totalCardSales)}</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Ventas por transferencia</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.totalTransferSales)}</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Ingresos manuales</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.totalOtherIncome)}</Text>
              </View>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Gastos manuales</Text>
                <Text style={styles.summaryValue}>{formatCurrency(currentSession.totalExpenses)}</Text>
              </View>
            </View>

            <View style={styles.actionsGrid}>
              <Pressable
                onPress={() => navigation.navigate('AddCashMovement', { movementType: 'income' })}
                style={styles.actionButton}
              >
                <Text style={styles.actionButtonText}>Registrar ingreso</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('AddCashMovement', { movementType: 'expense' })}
                style={styles.actionButton}
              >
                <Text style={styles.actionButtonText}>Registrar gasto</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('CashMovements', { cashSessionId: currentSession.id })}
                style={styles.actionButtonSecondary}
              >
                <Text style={styles.actionButtonSecondaryText}>Ver movimientos</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('CashHistory')}
                style={styles.actionButtonSecondary}
              >
                <Text style={styles.actionButtonSecondaryText}>Historial de cortes</Text>
              </Pressable>
            </View>

            <View style={styles.footerActions}>
              <Pressable
                onPress={() => navigation.navigate('CloseCashRegister', { cashSessionId: currentSession.id })}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>Cerrar caja</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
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
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
  },
  folio: {
    marginTop: 4,
    fontSize: 16,
    color: '#6B7280',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  statusBadgeClosed: {
    alignSelf: 'flex-start',
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusBadgeClosedText: {
    color: '#B91C1C',
    fontWeight: '600',
    fontSize: 15,
  },
  statusBadgeOpen: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusBadgeOpenText: {
    color: '#047857',
    fontWeight: '600',
    fontSize: 15,
  },
  dateText: {
    marginTop: 12,
    fontSize: 16,
    color: '#4B5563',
  },
  formGroup: {
    marginTop: 24,
  },
  label: {
    marginBottom: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 17,
    color: '#1F2937',
    backgroundColor: '#F9FAFB',
  },
  inputArea: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingTop: 16,
    fontSize: 17,
    color: '#1F2937',
    backgroundColor: '#F9FAFB',
    textAlignVertical: 'top',
  },
  primaryButton: {
    marginTop: 32,
    minHeight: 56,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButton: {
    marginTop: 16,
    minHeight: 56,
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#4B5563',
    fontSize: 17,
    fontWeight: '600',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  errorText: {
    marginTop: 16,
    color: '#B91C1C',
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    minHeight: 48,
    paddingHorizontal: 24,
    backgroundColor: '#2563EB',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryGrid: {
    marginTop: 24,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  summaryBox: {
    width: '47%',
    backgroundColor: '#F9FAFB',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  summaryBoxHighlighted: {
    width: '47%',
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
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
  },
  summaryValueHighlighted: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  actionsGrid: {
    marginTop: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    minWidth: '45%',
    minHeight: 52,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  actionButtonSecondary: {
    flex: 1,
    minWidth: '45%',
    minHeight: 52,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonSecondaryText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  footerActions: {
    marginTop: 32,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 32,
  },
  closeButton: {
    minHeight: 60,
    backgroundColor: '#DC2626',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
});
