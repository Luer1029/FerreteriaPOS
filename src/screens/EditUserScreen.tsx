import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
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

import { useAuth } from '../context/AuthContext';
import { getUserById, updateUser } from '../database/userRepository';
import type { RootStackParamList } from '../types/navigation';
import type { UserRole, User } from '../types/user';

type Props = NativeStackScreenProps<RootStackParamList, 'EditUser'>;

export function EditUserScreen({ navigation, route }: Props) {
  const { can } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');
  const [isActive, setIsActive] = useState(true);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUser = useCallback(async () => {
    try {
      const u = await getUserById(route.params.userId);
      if (u) {
        setUser(u);
        setName(u.name);
        setUsername(u.username);
        setRole(u.role);
        setIsActive(u.isActive);
      } else {
        setError('Usuario no encontrado');
      }
    } catch (err) {
      setError('Error al cargar datos del usuario');
    } finally {
      setLoading(false);
    }
  }, [route.params.userId]);

  useFocusEffect(
    useCallback(() => {
      if (!can('manage_users')) {
        navigation.replace('Dashboard');
        return;
      }
      void loadUser();
    }, [can, loadUser, navigation])
  );

  const handleSave = async () => {
    if (saving || !user) return;
    setError(null);

    const n = name.trim();
    const u = username.trim();

    if (!n) { setError('El nombre es obligatorio'); return; }
    if (!u) { setError('El usuario es obligatorio'); return; }
    if (u.includes(' ')) { setError('El usuario no puede contener espacios'); return; }
    if (!role) { setError('Selecciona un rol'); return; }

    setSaving(true);
    try {
      await updateUser({ id: user.id, name: n, username: u, role, isActive });
      Alert.alert('Éxito', 'Usuario actualizado correctamente', [
        { text: 'Aceptar', onPress: () => navigation.goBack() }
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar usuario');
    } finally {
      setSaving(false);
    }
  };

  const roleLabels: Record<UserRole, string> = {
    admin: 'Administrador',
    cashier: 'Cajero',
    inventory: 'Inventario'
  };

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" /></View>;
  }

  if (error && !user) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Regresar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.title}>Editar Usuario</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre completo</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Ej. Juan Pérez" />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre de usuario</Text>
            <TextInput style={styles.input} value={username} onChangeText={setUsername} placeholder="Ej. jperez" autoCapitalize="none" />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Rol</Text>
            <View style={styles.rolesRow}>
              {(['admin', 'cashier', 'inventory'] as const).map(r => (
                <Pressable
                  key={r}
                  style={[styles.roleButton, role === r && styles.roleButtonActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[styles.roleButtonText, role === r && styles.roleButtonTextActive]}>
                    {roleLabels[r]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Estado de la cuenta</Text>
            <View style={styles.rolesRow}>
              <Pressable
                style={[styles.roleButton, isActive && styles.statusButtonActive]}
                onPress={() => setIsActive(true)}
              >
                <Text style={[styles.roleButtonText, isActive && styles.statusTextActive]}>Activo</Text>
              </Pressable>
              <Pressable
                style={[styles.roleButton, !isActive && styles.statusButtonInactive]}
                onPress={() => setIsActive(false)}
              >
                <Text style={[styles.roleButtonText, !isActive && styles.statusTextInactive]}>Inactivo</Text>
              </Pressable>
            </View>
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Guardar cambios</Text>}
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={() => navigation.goBack()} disabled={saving}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  scroll: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  card: { backgroundColor: '#fff', padding: 24, borderRadius: 16, maxWidth: 600, width: '100%', alignSelf: 'center', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  title: { fontSize: 24, fontWeight: '700', color: '#1F2937', marginBottom: 24 },
  formGroup: { marginBottom: 20 },
  label: { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, height: 48, paddingHorizontal: 16, fontSize: 16, backgroundColor: '#F9FAFB' },
  rolesRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  roleButton: { flex: 1, minWidth: 100, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingVertical: 12, alignItems: 'center', backgroundColor: '#F9FAFB' },
  roleButtonActive: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  roleButtonText: { fontSize: 15, fontWeight: '500', color: '#4B5563' },
  roleButtonTextActive: { color: '#1D4ED8', fontWeight: '700' },
  statusButtonActive: { borderColor: '#059669', backgroundColor: '#ECFDF5' },
  statusTextActive: { color: '#047857', fontWeight: '700' },
  statusButtonInactive: { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
  statusTextInactive: { color: '#B91C1C', fontWeight: '700' },
  errorText: { color: '#DC2626', fontSize: 15, marginBottom: 16, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 12 },
  saveButton: { flex: 2, backgroundColor: '#2563EB', height: 52, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  saveButtonDisabled: { opacity: 0.7 },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancelButton: { flex: 1, backgroundColor: '#F3F4F6', height: 52, borderRadius: 8, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB' },
  cancelButtonText: { color: '#374151', fontSize: 16, fontWeight: '600' },
  backButton: { marginTop: 24, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: '#2563EB', borderRadius: 8 },
  backButtonText: { color: '#fff', fontWeight: '600' }
});
