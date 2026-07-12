import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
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

type Props = NativeStackScreenProps<RootStackParamList, 'AddCashMovement'>;

const EXAMPLES = {
  income: ['Cambio adicional', 'Aporte del propietario', 'Cobro externo'],
  expense: ['Compra menor', 'Transporte', 'Papelería', 'Retiro de efectivo'],
};

export function AddCashMovementScreen({ navigation, route }: Props) {
  const { movementType } = route.params;
  const isIncome = movementType === 'income';
  
  const { addCashMovement } = useCashRegister();
  
  const [amountStr, setAmountStr] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;
    setError(null);

    const amount = Number(amountStr.replace(',', '.'));
    if (!amountStr.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Ingresa un monto válido mayor a 0.');
      return;
    }
    if (!reason.trim()) {
      setError('El motivo es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      await addCashMovement(movementType, amount, reason.trim());
      Alert.alert('Éxito', 'Movimiento registrado correctamente', [
        { text: 'Aceptar', onPress: () => navigation.goBack() }
      ], { cancelable: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar el movimiento.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={80}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>
            {isIncome ? 'Registrar Ingreso' : 'Registrar Gasto'}
          </Text>
          <Text style={styles.subtitle}>
            {isIncome 
              ? 'Agrega dinero en efectivo a la caja actual.' 
              : 'Retira dinero en efectivo de la caja actual.'}
          </Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Monto</Text>
            <TextInput
              accessibilityLabel="Monto del movimiento"
              keyboardType="decimal-pad"
              onChangeText={setAmountStr}
              placeholder="0.00"
              placeholderTextColor="#6B7280"
              style={styles.input}
              value={amountStr}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Motivo</Text>
            <TextInput
              accessibilityLabel="Motivo del movimiento"
              onChangeText={setReason}
              placeholder={isIncome ? 'Ej. Cambio adicional' : 'Ej. Papelería'}
              placeholderTextColor="#6B7280"
              style={styles.input}
              value={reason}
            />
          </View>

          <View style={styles.examplesContainer}>
            <Text style={styles.examplesTitle}>Ejemplos comunes:</Text>
            <View style={styles.tagsContainer}>
              {EXAMPLES[movementType].map(example => (
                <Pressable
                  key={example}
                  onPress={() => setReason(example)}
                  style={styles.tag}
                >
                  <Text style={styles.tagText}>{example}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable
              disabled={saving}
              onPress={() => navigation.goBack()}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={handleSave}
              style={[
                styles.saveButton,
                isIncome ? styles.saveButtonIncome : styles.saveButtonExpense,
                saving && styles.disabled
              ]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Guardar</Text>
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
  card: {
    width: '100%',
    maxWidth: 600,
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
  examplesContainer: {
    marginTop: 16,
  },
  examplesTitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  tagText: {
    color: '#4B5563',
    fontSize: 14,
  },
  errorText: {
    marginTop: 24,
    color: '#B91C1C',
    fontSize: 16,
    textAlign: 'center',
  },
  actions: {
    marginTop: 32,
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
  saveButton: {
    flex: 2,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  saveButtonIncome: {
    backgroundColor: '#059669',
  },
  saveButtonExpense: {
    backgroundColor: '#DC2626',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
