import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import { useSuppliers } from '../context/SuppliersContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'EditSupplier'>;

type FV = { businessName: string; contactName: string; phone: string; email: string; address: string; taxId: string; notes: string };
type FE = Partial<Record<keyof FV, string>>;

export function EditSupplierScreen({ navigation, route }: Props) {
  const { supplierId } = route.params;
  const { suppliers, updateSupplier } = useSuppliers();
  const supplier = suppliers.find((s) => s.id === supplierId);

  const [values, setValues] = useState<FV>(() => ({
    businessName: supplier?.businessName ?? '',
    contactName: supplier?.contactName ?? '',
    phone: supplier?.phone ?? '',
    email: supplier?.email ?? '',
    address: supplier?.address ?? '',
    taxId: supplier?.taxId ?? '',
    notes: supplier?.notes ?? '',
  }));
  const [errors, setErrors] = useState<FE>({});
  const [saving, setSaving] = useState(false);

  const updateValue = (field: keyof FV, value: string) => {
    setValues((c) => ({ ...c, [field]: value }));
    setErrors((c) => ({ ...c, [field]: undefined }));
  };

  if (!supplier) {
    return (
      <View style={styles.notFoundContainer}>
        <Text style={styles.title}>Proveedor no encontrado</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.returnButton, pressed && styles.buttonPressed]}>
          <Text style={styles.saveButtonText}>Regresar</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = async () => {
    if (saving) return;
    const nextErrors: FE = {};
    if (!values.businessName.trim()) nextErrors.businessName = 'El nombre comercial es obligatorio.';
    if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = 'El correo no tiene un formato válido.';
    }
    if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors); return; }

    setSaving(true);
    try {
      await updateSupplier({
        id: supplier.id,
        businessName: values.businessName.trim(),
        contactName: values.contactName.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        address: values.address.trim(),
        taxId: values.taxId.trim(),
        notes: values.notes.trim(),
        createdAt: supplier.createdAt,
        updatedAt: new Date().toISOString(),
      });
      Alert.alert('Listo', 'Proveedor actualizado correctamente.', [
        { text: 'Aceptar', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible actualizar el proveedor.';
      if (msg.includes('Ya existe')) setErrors((c) => ({ ...c, businessName: msg }));
      else Alert.alert('Error al actualizar', msg);
    } finally { setSaving(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={80} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.formCard}>
          <Text style={styles.title}>Editar proveedor</Text>
          <Text style={styles.subtitle}>Actualiza la información del proveedor.</Text>

          <FormField error={errors.businessName} label="Nombre comercial" onChangeText={(v) => updateValue('businessName', v)} value={values.businessName} />
          <FormField error={errors.contactName} label="Nombre del contacto" onChangeText={(v) => updateValue('contactName', v)} value={values.contactName} />
          <FormField error={errors.phone} keyboardType="phone-pad" label="Teléfono" onChangeText={(v) => updateValue('phone', v)} value={values.phone} />
          <FormField error={errors.email} keyboardType="email-address" label="Correo electrónico" onChangeText={(v) => updateValue('email', v)} value={values.email} />
          <FormField error={errors.address} label="Dirección" multiline onChangeText={(v) => updateValue('address', v)} value={values.address} />
          <FormField error={errors.taxId} label="RFC" autoCapitalize="characters" onChangeText={(v) => updateValue('taxId', v)} value={values.taxId} />
          <FormField error={errors.notes} label="Notas" multiline onChangeText={(v) => updateValue('notes', v)} value={values.notes} />

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void handleSave(); }}
              style={({ pressed }) => [styles.saveButton, pressed && styles.buttonPressed, saving && styles.buttonDisabled]}>
              <Text style={styles.saveButtonText}>{saving ? 'Guardando...' : 'Guardar cambios'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FormFieldProps = {
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  error?: string;
  keyboardType?: import('react-native').KeyboardTypeOptions;
  label: string;
  multiline?: boolean;
  onChangeText: (value: string) => void;
  value: string;
};

function FormField({ autoCapitalize, error, keyboardType = 'default', label, multiline = false, onChangeText, value }: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        onChangeText={onChangeText}
        placeholder={`Ingresa ${label.toLocaleLowerCase('es-MX')}`}
        placeholderTextColor="#6B7280"
        style={[styles.input, multiline && styles.multilineInput, error && styles.inputError]}
        value={value}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 32 },
  formCard: { width: '100%', maxWidth: 820, alignSelf: 'center', borderRadius: 18, backgroundColor: '#FFFFFF', padding: 32, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  title: { color: '#1F2937', fontSize: 34, fontWeight: '700' },
  subtitle: { marginTop: 8, marginBottom: 12, color: '#6B7280', fontSize: 18 },
  field: { marginTop: 20 },
  label: { marginBottom: 8, color: '#374151', fontSize: 17, fontWeight: '600' },
  input: { minHeight: 58, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#1F2937', fontSize: 18, paddingHorizontal: 16 },
  multilineInput: { minHeight: 100, paddingTop: 16, textAlignVertical: 'top' },
  inputError: { borderColor: '#B91C1C' },
  errorText: { marginTop: 6, color: '#B91C1C', fontSize: 15 },
  actions: { marginTop: 32, flexDirection: 'row', gap: 16 },
  saveButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  saveButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  cancelButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#6B7280', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 20 },
  cancelButtonText: { color: '#374151', fontSize: 18, fontWeight: '600' },
  buttonPressed: { opacity: 0.75 },
  buttonDisabled: { opacity: 0.5 },
  notFoundContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  returnButton: { minWidth: 220, minHeight: 58, marginTop: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20 },
});
