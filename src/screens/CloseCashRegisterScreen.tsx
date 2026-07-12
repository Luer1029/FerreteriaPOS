import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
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
import { getCashSessionSummary } from '../database/cashRegisterRepository';
import type { CashSessionSummary } from '../types/cashRegister';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'CloseCashRegister'>;

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

export function CloseCashRegisterScreen({ navigation, route }: Props) {
  const { cashSessionId } = route.params;
  const { closeSession } = useCashRegister();

  const [summary, setSummary] = useState<CashSessionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [countedCashStr, setCountedCashStr] = useState('');
  const [notes, setNotes] = useState('');
  const [closing, setClosing] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCashSessionSummary(cashSessionId);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar los totales de la caja.');
    } finally {
      setLoading(false);
    }
  }, [cashSessionId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const countedCash = Number(countedCashStr.replace(',', '.'));
  const isValidCountedCash = countedCashStr.trim() !== '' && Number.isFinite(countedCash) && countedCash >= 0;
  
  let difference = 0;
  let diffStatus = 'Ingresa el efectivo';
  let diffColor = '#6B7280';
  let diffBg = '#F3F4F6';

  if (summary && isValidCountedCash) {
    difference = countedCash - summary.expectedCash;
    if (Math.abs(difference) < 0.01) {
      diffStatus = 'Caja exacta';
      diffColor = '#047857'; // green
      diffBg = '#ECFDF5';
    } else if (difference > 0) {
      diffStatus = 'Sobrante';
      diffColor = '#0369A1'; // blue
      diffBg = '#E0F2FE';
    } else {
      diffStatus = 'Faltante';
      diffColor = '#B91C1C'; // red
      diffBg = '#FEF2F2';
    }
  }

  const handleClose = () => {
    if (closing || !summary) return;

    if (!isValidCountedCash) {
      Alert.alert('Error', 'Ingresa una cantidad válida de efectivo contado.');
      return;
    }

    Alert.alert(
      '¿Deseas cerrar la caja?',
      'Una vez cerrada, no podrás registrar más movimientos en este turno.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar caja',
          style: 'destructive',
          onPress: async () => {
            setClosing(true);
            try {
              await closeSession(countedCash, notes.trim());
              Alert.alert(
                'Caja cerrada correctamente',
                `Efectivo esperado: ${formatCurrency(summary.expectedCash)}\nEfectivo contado: ${formatCurrency(countedCash)}\nDiferencia: ${formatCurrency(difference)}`,
                [
                  { text: 'Aceptar', onPress: () => navigation.navigate('Dashboard') }
                ],
                { cancelable: false }
              );
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Ocurrió un error al cerrar la caja.');
              setClosing(false);
            }
          }
        }
      ]
    );
  };

  if (loading || !summary) {
    return (
      <View style={styles.centered}>
        {loading ? <ActivityIndicator size="large" /> : (
          <>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void loadSummary()} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </Pressable>
          </>
        )}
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
        <View style={styles.card}>
          <Text style={styles.title}>Cierre de caja</Text>
          <Text style={styles.subtitle}>Verifica los totales y realiza el corte.</Text>

          <View style={styles.summarySection}>
            <Text style={styles.sectionTitle}>Resumen de totales</Text>
            <View style={styles.row}>
              <Text style={styles.label}>Fondo inicial</Text>
              <Text style={styles.value}>{formatCurrency(summary.expectedCash - summary.cashSalesTotal - summary.otherIncome + summary.expenses)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Efectivo por ventas</Text>
              <Text style={styles.value}>{formatCurrency(summary.cashSalesTotal)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Ingresos manuales</Text>
              <Text style={styles.value}>{formatCurrency(summary.otherIncome)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Gastos manuales</Text>
              <Text style={styles.value}>-{formatCurrency(summary.expenses)}</Text>
            </View>
            <View style={[styles.row, styles.highlightRow]}>
              <Text style={styles.labelHighlight}>Efectivo esperado</Text>
              <Text style={styles.valueHighlight}>{formatCurrency(summary.expectedCash)}</Text>
            </View>
            
            <View style={styles.divider} />
            
            <View style={styles.row}>
              <Text style={styles.label}>Ventas con tarjeta</Text>
              <Text style={styles.value}>{formatCurrency(summary.cardSalesTotal)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Ventas por transferencia</Text>
              <Text style={styles.value}>{formatCurrency(summary.transferSalesTotal)}</Text>
            </View>
          </View>

          <View style={styles.inputSection}>
            <Text style={styles.sectionTitle}>Efectivo en caja</Text>
            
            <View style={styles.formGroup}>
              <Text style={styles.inputLabel}>Efectivo contado</Text>
              <TextInput
                accessibilityLabel="Efectivo contado"
                keyboardType="decimal-pad"
                onChangeText={setCountedCashStr}
                placeholder="0.00"
                placeholderTextColor="#6B7280"
                style={styles.input}
                value={countedCashStr}
              />
            </View>

            {isValidCountedCash && (
              <View style={[styles.differenceBadge, { backgroundColor: diffBg }]}>
                <Text style={styles.differenceLabel}>Diferencia:</Text>
                <Text style={[styles.differenceValue, { color: diffColor }]}>
                  {difference > 0 ? '+' : ''}{formatCurrency(difference)} ({diffStatus})
                </Text>
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={styles.inputLabel}>Notas de cierre (Opcional)</Text>
              <TextInput
                accessibilityLabel="Notas de cierre"
                onChangeText={setNotes}
                placeholder="Observaciones sobre sobrantes, faltantes, etc."
                placeholderTextColor="#6B7280"
                style={styles.inputArea}
                value={notes}
                multiline
                numberOfLines={3}
              />
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              disabled={closing}
              onPress={() => navigation.goBack()}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable
              disabled={closing || !isValidCountedCash}
              onPress={handleClose}
              style={[styles.closeButton, (closing || !isValidCountedCash) && styles.disabled]}
            >
              {closing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.closeButtonText}>Cerrar caja</Text>
              )}
            </Pressable>
          </View>

        </View>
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
    maxWidth: 700,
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
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 16,
  },
  summarySection: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  highlightRow: {
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    padding: 12,
    borderRadius: 8,
  },
  label: {
    fontSize: 16,
    color: '#4B5563',
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  labelHighlight: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  valueHighlight: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 12,
  },
  inputSection: {
    marginBottom: 32,
  },
  formGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    marginBottom: 8,
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 16,
    fontSize: 18,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  inputArea: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    fontSize: 16,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
    textAlignVertical: 'top',
  },
  differenceBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
  },
  differenceLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  differenceValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 16,
  },
  cancelButton: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 17,
    fontWeight: '600',
  },
  closeButton: {
    flex: 2,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#DC2626',
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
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
