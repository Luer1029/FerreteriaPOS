import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import { useSuppliers } from '../context/SuppliersContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'AddSupplier'>;

type FV = { businessName: string; contactName: string; phone: string; email: string; address: string; taxId: string; notes: string };
type FE = Partial<Record<keyof FV, string>>;

const INIT: FV = { businessName: '', contactName: '', phone: '', email: '', address: '', taxId: '', notes: '' };

export function AddSupplierScreen({ navigation }: Props) {
  const [v, setV] = useState<FV>(INIT);
  const [e, setE] = useState<FE>({});
  const [saving, setSaving] = useState(false);
  const { addSupplier } = useSuppliers();

  const upd = (f: keyof FV, val: string) => { setV(c => ({ ...c, [f]: val })); setE(c => ({ ...c, [f]: undefined })); };

  const save = async () => {
    if (saving) return;
    const ne: FE = {};
    if (!v.businessName.trim()) ne.businessName = 'El nombre comercial es obligatorio.';
    if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) ne.email = 'El correo no tiene un formato válido.';
    if (Object.keys(ne).length > 0) { setE(ne); return; }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await addSupplier({ id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, businessName: v.businessName.trim(), contactName: v.contactName.trim(), phone: v.phone.trim(), email: v.email.trim(), address: v.address.trim(), taxId: v.taxId.trim(), notes: v.notes.trim(), createdAt: now, updatedAt: now });
      Alert.alert('Listo', 'Proveedor guardado correctamente.', [{ text: 'Aceptar', onPress: () => navigation.goBack() }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible guardar el proveedor.';
      if (msg.includes('Ya existe')) setE(c => ({ ...c, businessName: msg }));
      else Alert.alert('Error al guardar', msg);
    } finally { setSaving(false); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={80} style={s.container}>
      <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={s.formCard}>
          <Text style={s.title}>Agregar proveedor</Text>
          <Text style={s.subtitle}>Registra un nuevo proveedor.</Text>
          <FF er={e.businessName} label="Nombre comercial" onC={val => upd('businessName', val)} val={v.businessName} />
          <FF er={e.contactName} label="Nombre del contacto" onC={val => upd('contactName', val)} val={v.contactName} />
          <FF er={e.phone} kb="phone-pad" label="Teléfono" onC={val => upd('phone', val)} val={v.phone} />
          <FF er={e.email} kb="email-address" label="Correo electrónico" onC={val => upd('email', val)} val={v.email} />
          <FF er={e.address} label="Dirección" ml onC={val => upd('address', val)} val={v.address} />
          <FF er={e.taxId} label="RFC" ac="characters" onC={val => upd('taxId', val)} val={v.taxId} />
          <FF er={e.notes} label="Notas" ml onC={val => upd('notes', val)} val={v.notes} />
          <View style={s.actions}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => { void save(); }} style={({ pressed }) => [s.saveBtn, pressed && s.bp, saving && s.bd]}>
              <Text style={s.saveTxt}>{saving ? 'Guardando...' : 'Guardar proveedor'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={({ pressed }) => [s.cancelBtn, pressed && s.bp]}>
              <Text style={s.cancelTxt}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FF({ ac, er, kb = 'default', label, ml, onC, val }: { ac?: 'none' | 'sentences' | 'words' | 'characters'; er?: string; kb?: import('react-native').KeyboardTypeOptions; label: string; ml?: boolean; onC: (v: string) => void; val: string }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} autoCapitalize={ac} keyboardType={kb} multiline={ml} numberOfLines={ml ? 3 : 1} onChangeText={onC} placeholder={`Ingresa ${label.toLocaleLowerCase('es-MX')}`} placeholderTextColor="#6B7280" style={[s.input, ml && s.mlInput, er && s.inputErr]} value={val} />
      {er && <Text style={s.errTxt}>{er}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 32 },
  formCard: { width: '100%', maxWidth: 820, alignSelf: 'center', borderRadius: 18, backgroundColor: '#FFFFFF', padding: 32, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  title: { color: '#1F2937', fontSize: 34, fontWeight: '700' },
  subtitle: { marginTop: 8, marginBottom: 12, color: '#6B7280', fontSize: 18 },
  field: { marginTop: 20 },
  label: { marginBottom: 8, color: '#374151', fontSize: 17, fontWeight: '600' },
  input: { minHeight: 58, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFF', color: '#1F2937', fontSize: 18, paddingHorizontal: 16 },
  mlInput: { minHeight: 100, paddingTop: 16, textAlignVertical: 'top' },
  inputErr: { borderColor: '#B91C1C' },
  errTxt: { marginTop: 6, color: '#B91C1C', fontSize: 15 },
  actions: { marginTop: 32, flexDirection: 'row', gap: 16 },
  saveBtn: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  saveTxt: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  cancelBtn: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#6B7280', borderRadius: 12, backgroundColor: '#FFF', paddingHorizontal: 20 },
  cancelTxt: { color: '#374151', fontSize: 18, fontWeight: '600' },
  bp: { opacity: 0.75 },
  bd: { opacity: 0.5 },
});
