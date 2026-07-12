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
import { changeUserPassword, getUserById, authenticateUser } from '../database/userRepository';
import type { RootStackParamList } from '../types/navigation';
import type { User } from '../types/user';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

export function ChangePasswordScreen({ navigation, route }: Props) {
  const { can, currentUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSelf = currentUser?.id === route.params.userId;

  const loadUser = useCallback(async () => {
    try {
      const u = await getUserById(route.params.userId);
      if (u) {
        setUser(u);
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
      // Only admin or the user themselves can change password
      if (!isSelf && !can('manage_users')) {
        navigation.replace('Dashboard');
        return;
      }
      void loadUser();
    }, [can, isSelf, loadUser, navigation])
  );

  const handleSave = async () => {
    if (saving || !user) return;
    setError(null);

    if (isSelf && !currentPassword) {
      setError('Debes ingresar tu contraseña actual');
      return;
    }
    if (newPassword.length < 6) {
      setError('La nueva contraseña debe tener mínimo 6 caracteres');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }

    setSaving(true);
    try {
      // If user is changing their own password, verify current password first
      if (isSelf) {
        await authenticateUser(user.username, currentPassword);
      }
      
      await changeUserPassword(user.id, newPassword);
      
      Alert.alert('Éxito', 'Contraseña actualizada correctamente', [
        { text: 'Aceptar', onPress: () => navigation.goBack() }
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cambiar contraseña');
    } finally {
      setSaving(false);
    }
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
          <Text style={styles.title}>
            {isSelf ? 'Cambiar mi contraseña' : `Cambiar contraseña de ${user?.name}`}
          </Text>

          {isSelf && (
            <View style={styles.formGroup}>
              <Text style={styles.label}>Contraseña actual</Text>
              <TextInput 
                style={styles.input} 
                value={currentPassword} 
                onChangeText={setCurrentPassword} 
                secureTextEntry 
                placeholder="Ingresa tu contraseña actual" 
              />
            </View>
          )}

          <View style={styles.formGroup}>
            <Text style={styles.label}>Nueva contraseña</Text>
            <TextInput 
              style={styles.input} 
              value={newPassword} 
              onChangeText={setNewPassword} 
              secureTextEntry 
              placeholder="Mínimo 6 caracteres" 
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Confirmar nueva contraseña</Text>
            <TextInput 
              style={styles.input} 
              value={confirmPassword} 
              onChangeText={setConfirmPassword} 
              secureTextEntry 
              placeholder="Repite la nueva contraseña" 
            />
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Guardar contraseña</Text>}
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
