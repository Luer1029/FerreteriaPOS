import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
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

import { useCategories } from '../context/CategoriesContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'EditCategory'>;

type FormValues = {
  name: string;
  description: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

export function EditCategoryScreen({ navigation, route }: Props) {
  const { categoryId } = route.params;
  const { categories, updateCategory } = useCategories();
  const category = categories.find((cat) => cat.id === categoryId);

  const [values, setValues] = useState<FormValues>(() => ({
    name: category?.name ?? '',
    description: category?.description ?? '',
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const updateValue = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  if (!category) {
    return (
      <View style={styles.notFoundContainer}>
        <Text style={styles.title}>Categoría no encontrada</Text>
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

    const nextErrors: FormErrors = {};
    if (!values.name.trim()) nextErrors.name = 'El nombre es obligatorio.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      await updateCategory({
        id: category.id,
        name: values.name.trim(),
        description: values.description.trim(),
        createdAt: category.createdAt,
        updatedAt: new Date().toISOString(),
      });

      Alert.alert('Listo', 'Categoría actualizada correctamente.', [
        { text: 'Aceptar', onPress: () => navigation.goBack() },
      ]);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : 'No fue posible actualizar la categoría.';
      if (message.includes('Ya existe')) {
        setErrors((current) => ({ ...current, name: message }));
      } else {
        Alert.alert('Error al actualizar', message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={80}
      style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.formCard}>
          <Text style={styles.title}>Editar categoría</Text>
          <Text style={styles.subtitle}>Actualiza la información de la categoría.</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              accessibilityLabel="Nombre de la categoría"
              onChangeText={(value) => updateValue('name', value)}
              placeholder="Ej. Herramientas"
              placeholderTextColor="#6B7280"
              style={[styles.input, errors.name && styles.inputError]}
              value={values.name}
            />
            {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Descripción</Text>
            <TextInput
              accessibilityLabel="Descripción de la categoría"
              multiline
              numberOfLines={3}
              onChangeText={(value) => updateValue('description', value)}
              placeholder="Descripción opcional"
              placeholderTextColor="#6B7280"
              style={[styles.input, styles.multilineInput, errors.description && styles.inputError]}
              value={values.description}
            />
            {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => { void handleSave(); }}
              style={({ pressed }) => [styles.saveButton, pressed && styles.buttonPressed, saving && styles.buttonDisabled]}>
              <Text style={styles.saveButtonText}>{saving ? 'Guardando...' : 'Guardar cambios'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}>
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
