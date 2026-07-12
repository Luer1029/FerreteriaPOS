import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, Alert, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { useCustomers } from '../context/CustomersContext';
import { getCustomerById } from '../database/customerRepository';

type Props = NativeStackScreenProps<RootStackParamList, 'EditCustomer'>;

export function EditCustomerScreen({ navigation, route }: Props) {
  const { customerId } = route.params;
  const { editCustomer } = useCustomers();
  
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCustomer = useCallback(async () => {
    try {
      const customer = await getCustomerById(customerId);
      if (!customer) throw new Error('Cliente no encontrado.');
      setName(customer.name);
      setBusinessName(customer.businessName);
      setPhone(customer.phone);
      setEmail(customer.email);
      setAddress(customer.address);
      setTaxId(customer.taxId);
      setNotes(customer.notes);
      setIsActive(customer.isActive);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el cliente.');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadCustomer();
  }, [loadCustomer]);

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    
    if (!name.trim()) {
      setError('El nombre del cliente es obligatorio.');
      return;
    }
    
    if (email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError('El formato del correo electrónico no es válido.');
        return;
      }
    }

    setSaving(true);
    try {
      await editCustomer({
        id: customerId,
        name,
        businessName,
        phone,
        email,
        address,
        taxId,
        notes,
        isActive
      });
      Alert.alert('Éxito', 'Cliente actualizado correctamente', [
        { text: 'Aceptar', onPress: () => navigation.goBack() }
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar el cliente.');
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Editar cliente</Text>
          
          {error ? <View style={styles.errorContainer}><Text style={styles.errorText}>{error}</Text></View> : null}

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre <Text style={styles.required}>*</Text></Text>
            <TextInput
              style={styles.input}
              placeholder="Juan Pérez"
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre del negocio (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ferretería El Tornillo"
              value={businessName}
              onChangeText={setBusinessName}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, styles.flex1]}>
              <Text style={styles.label}>Teléfono (Opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="555-1234"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>
            <View style={[styles.formGroup, styles.flex1]}>
              <Text style={styles.label}>RFC (Opcional)</Text>
              <TextInput
                style={styles.input}
                placeholder="XAXX010101000"
                autoCapitalize="characters"
                value={taxId}
                onChangeText={setTaxId}
              />
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Correo electrónico (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="juan@ejemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Dirección (Opcional)</Text>
            <TextInput
              style={styles.input}
              placeholder="Calle Principal 123"
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Notas (Opcional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Información adicional del cliente..."
              multiline
              numberOfLines={3}
              value={notes}
              onChangeText={setNotes}
            />
          </View>

          <View style={styles.actions}>
            <Pressable
              style={[styles.saveBtn, saving && styles.disabledBtn]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Guardar cambios</Text>}
            </Pressable>
            <Pressable
              style={styles.cancelBtn}
              onPress={() => navigation.goBack()}
              disabled={saving}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  center: { justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 24, alignItems: 'center' },
  card: { width: '100%', maxWidth: 700, backgroundColor: '#FFFFFF', padding: 32, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 3 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827', marginBottom: 24 },
  errorContainer: { backgroundColor: '#FEF2F2', padding: 16, borderRadius: 8, marginBottom: 20, borderWidth: 1, borderColor: '#FCA5A5' },
  errorText: { color: '#DC2626', fontSize: 15, fontWeight: '500' },
  formGroup: { marginBottom: 20 },
  row: { flexDirection: 'row', gap: 16 },
  flex1: { flex: 1 },
  label: { fontSize: 15, fontWeight: '600', color: '#374151', marginBottom: 8 },
  required: { color: '#DC2626' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#111827', backgroundColor: '#F9FAFB' },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: 16, marginTop: 12 },
  saveBtn: { flex: 2, backgroundColor: '#2563EB', paddingVertical: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  cancelBtn: { flex: 1, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB', paddingVertical: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cancelBtnText: { color: '#4B5563', fontSize: 16, fontWeight: '600' },
  disabledBtn: { opacity: 0.7 },
});
