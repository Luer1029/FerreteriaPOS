import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { getCustomerById } from '../database/customerRepository';
import { getCustomerCreditSummary, getCreditSaleById, createCustomerPayment } from '../database/customerCreditRepository';
import { useAuth } from '../context/AuthContext';
import { useCashRegister } from '../context/CashRegisterContext';
import type { CustomerPaymentMethod, CreditSale } from '../types/customerCredit';

type Props = NativeStackScreenProps<RootStackParamList, 'AddCustomerPayment'>;

const PAYMENT_LABELS: Record<CustomerPaymentMethod, string> = { cash: 'Efectivo', card: 'Tarjeta', transfer: 'Transferencia' };

export function AddCustomerPaymentScreen({ navigation, route }: Props) {
  const { customerId, creditSaleId } = route.params;
  const { currentUser } = useAuth();
  const { currentSession, refreshCurrentSession } = useCashRegister();
  
  const [customer, setCustomer] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [account, setAccount] = useState<CreditSale | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<CustomerPaymentMethod>('cash');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [cust, sum] = await Promise.all([
        getCustomerById(customerId),
        getCustomerCreditSummary(customerId)
      ]);
      setCustomer(cust);
      setSummary(sum);
      if (creditSaleId) {
        const acc = await getCreditSaleById(creditSaleId);
        setAccount(acc);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  }, [customerId, creditSaleId]);

  useEffect(() => { void loadData(); }, [loadData]);

  const maxAmount = account ? account.pendingAmount : (summary?.totalPending || 0);

  const handleConfirm = () => {
    const numAmount = Number(amount.replace(',', '.'));
    if (!amount.trim() || isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Monto inválido', 'Por favor ingresa un monto mayor a cero.');
      return;
    }
    if (numAmount > maxAmount) {
      Alert.alert('Monto excedido', `No puedes abonar más del saldo pendiente ($${maxAmount.toFixed(2)}).`);
      return;
    }
    if (paymentMethod === 'cash' && !currentSession) {
      Alert.alert('Caja cerrada', 'Debes abrir caja para registrar abonos en efectivo.');
      return;
    }

    Alert.alert(
      '¿Deseas registrar este abono?',
      `Cliente: ${customer.name}\nMonto: $${numAmount.toFixed(2)}\nMétodo: ${PAYMENT_LABELS[paymentMethod]}`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Registrar', onPress: savePayment }
      ]
    );
  };

  const savePayment = async () => {
    if (saving || !currentUser) return;
    setSaving(true);
    try {
      const numAmount = Number(amount.replace(',', '.'));
      const payment = await createCustomerPayment({
        customerId,
        creditSaleId: creditSaleId || null,
        amount: numAmount,
        paymentMethod,
        userId: currentUser.id,
        notes: notes.trim() || undefined
      }, paymentMethod === 'cash' ? currentSession?.id : undefined);

      if (paymentMethod === 'cash') {
        await refreshCurrentSession();
      }

      Alert.alert(
        'Abono registrado correctamente',
        `Folio: ${payment.folio}\nMonto: $${payment.amount.toFixed(2)}\nSaldo restante: $${(maxAmount - numAmount).toFixed(2)}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible registrar el abono.');
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" /></View>;
  if (error || !customer) return <View style={styles.center}><Text style={styles.errorText}>{error}</Text></View>;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.title}>Registrar Abono</Text>
          <Text style={styles.subtitle}>{customer.name}</Text>
          
          <View style={styles.infoBox}>
            <Text style={styles.infoLabel}>{account ? 'Saldo de la cuenta' : 'Saldo total del cliente'}</Text>
            <Text style={styles.infoValue}>${maxAmount.toFixed(2)}</Text>
            {account && <Text style={styles.accountRef}>Ref: Venta {account.saleFolio}</Text>}
          </View>

          <Text style={styles.label}>Monto a abonar</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor="#9CA3AF"
          />

          <Text style={styles.label}>Método de pago</Text>
          <View style={styles.methods}>
            <PaymentBtn active={paymentMethod === 'cash'} label="Efectivo" onPress={() => setPaymentMethod('cash')} />
            <PaymentBtn active={paymentMethod === 'card'} label="Tarjeta" onPress={() => setPaymentMethod('card')} />
            <PaymentBtn active={paymentMethod === 'transfer'} label="Transferencia" onPress={() => setPaymentMethod('transfer')} />
          </View>
          
          {paymentMethod === 'cash' && !currentSession && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>No hay una caja abierta. No podrás registrar abonos en efectivo.</Text>
            </View>
          )}

          <Text style={styles.label}>Notas (Opcional)</Text>
          <TextInput
            style={[styles.input, { height: 80 }]}
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Añadir notas del abono..."
            placeholderTextColor="#9CA3AF"
          />

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={() => navigation.goBack()} disabled={saving}>
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </Pressable>
            <Pressable style={[styles.saveBtn, saving && styles.disabledBtn]} onPress={handleConfirm} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Registrar abono</Text>}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PaymentBtn({ active, label, onPress }: { active: boolean, label: string, onPress: () => void }) {
  return (
    <Pressable style={[styles.methodBtn, active && styles.methodBtnActive]} onPress={onPress}>
      <Text style={[styles.methodText, active && styles.methodTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scroll: { padding: 24, justifyContent: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#DC2626', fontSize: 16 },
  card: { backgroundColor: '#FFF', padding: 24, borderRadius: 16, maxWidth: 600, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#111827' },
  subtitle: { fontSize: 18, color: '#4B5563', marginBottom: 20 },
  infoBox: { backgroundColor: '#F3F4F6', padding: 16, borderRadius: 12, marginBottom: 20 },
  infoLabel: { fontSize: 14, color: '#6B7280' },
  infoValue: { fontSize: 24, fontWeight: 'bold', color: '#1F2937', marginTop: 4 },
  accountRef: { fontSize: 14, color: '#4B5563', marginTop: 8 },
  label: { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 16 },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12, fontSize: 18, color: '#1F2937' },
  methods: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  methodBtn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#F9FAFB' },
  methodBtnActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  methodText: { color: '#4B5563', fontWeight: '600' },
  methodTextActive: { color: '#1D4ED8' },
  warningBox: { backgroundColor: '#FEF2F2', padding: 12, borderRadius: 8, marginTop: 12 },
  warningText: { color: '#B91C1C', fontSize: 14 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 32 },
  cancelBtn: { flex: 1, padding: 16, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB' },
  cancelBtnText: { fontSize: 16, fontWeight: 'bold', color: '#4B5563' },
  saveBtn: { flex: 1, padding: 16, alignItems: 'center', borderRadius: 12, backgroundColor: '#10B981' },
  saveBtnText: { fontSize: 16, fontWeight: 'bold', color: '#FFF' },
  disabledBtn: { opacity: 0.7 }
});
