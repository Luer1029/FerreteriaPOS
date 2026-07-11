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
  type KeyboardTypeOptions,
} from 'react-native';

import { useProducts } from '../context/ProductsContext';
import { getProductByBarcode } from '../database/productRepository';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, "EditProduct">;

type FormValues = {
  name: string;
  barcode: string;
  price: string;
  stock: string;
  category: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

export function EditProductScreen({ navigation, route }: Props) {
  const { productId } = route.params;
  const { products, updateProduct } = useProducts();
  const product = products.find((item) => item.id === productId);
  const [values, setValues] = useState<FormValues>(() => ({
    name: product?.name ?? "",
    barcode: product?.barcode ?? "",
    price: product?.price.toString() ?? "",
    stock: product?.stock.toString() ?? "",
    category: product?.category ?? "",
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const updateValue = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  if (!product) {
    return (
      <View style={styles.notFoundContainer}>
        <Text style={styles.title}>Producto no encontrado</Text>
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
    const nextErrors: FormErrors = {};
    const price = Number(values.price.replace(",", "."));
    const stock = Number(values.stock);
    const barcode = values.barcode.trim();

    if (!values.name.trim()) nextErrors.name = "El nombre es obligatorio.";
    if (!barcode) nextErrors.barcode = "El código de barras es obligatorio.";
    if (!values.price.trim() || !Number.isFinite(price) || price <= 0) nextErrors.price = "El precio debe ser mayor que 0.";
    if (!values.stock.trim() || !Number.isFinite(stock) || stock < 0) nextErrors.stock = "La existencia no puede ser negativa.";
    if (!values.category.trim()) nextErrors.category = "La categoría es obligatoria.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      const existingProduct = await getProductByBarcode(barcode);
      if (existingProduct && existingProduct.id !== product.id) {
        setErrors((current) => ({ ...current, barcode: "Ya existe un producto con este código de barras." }));
        return;
      }

      await updateProduct({
        id: product.id,
        name: values.name.trim(),
        barcode,
        price,
        stock,
        category: values.category.trim(),
      });

      Alert.alert("Producto actualizado correctamente", "", [
        { text: "Aceptar", onPress: () => navigation.goBack() },
      ]);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : "No fue posible actualizar el producto.";
      Alert.alert("Error al actualizar", message);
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
          <Text style={styles.title}>Editar producto</Text>
          <Text style={styles.subtitle}>Actualiza la información del producto.</Text>

          <FormField
            error={errors.name}
            label="Nombre del producto"
            onChangeText={(value) => updateValue("name", value)}
            value={values.name}
          />
          <FormField
            error={errors.barcode}
            label="Código de barras"
            onChangeText={(value) => updateValue("barcode", value)}
            value={values.barcode}
          />
          <FormField
            error={errors.price}
            keyboardType="decimal-pad"
            label="Precio de venta"
            onChangeText={(value) => updateValue("price", value)}
            value={values.price}
          />
          <FormField
            error={errors.stock}
            keyboardType="numeric"
            label="Existencia"
            onChangeText={(value) => updateValue("stock", value)}
            value={values.stock}
          />
          <FormField
            error={errors.category}
            label="Categoría"
            onChangeText={(value) => updateValue("category", value)}
            value={values.category}
          />

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={handleSave}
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

type FormFieldProps = {
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  label: string;
  onChangeText: (value: string) => void;
  value: string;
};

function FormField({ error, keyboardType = "default", label, onChangeText, value }: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={`Ingresa ${label.toLocaleLowerCase("es-MX")}`}
        placeholderTextColor="#6B7280"
        style={[styles.input, error && styles.inputError]}
        value={value}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scrollContent: { flexGrow: 1, justifyContent: "center", padding: 32 },
  formCard: { width: '100%', maxWidth: 820, alignSelf: 'center', borderRadius: 18, backgroundColor: '#FFFFFF', padding: 32, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  title: { color: '#1F2937', fontSize: 34, fontWeight: '700' },
  subtitle: { marginTop: 8, marginBottom: 12, color: '#6B7280', fontSize: 18 },
  field: { marginTop: 20 },
  label: { marginBottom: 8, color: '#374151', fontSize: 17, fontWeight: '600' },
  input: { minHeight: 58, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#1F2937', fontSize: 18, paddingHorizontal: 16 },
  inputError: { borderColor: '#B91C1C' },
  errorText: { marginTop: 6, color: '#B91C1C', fontSize: 15 },
  actions: { marginTop: 32, flexDirection: 'row', gap: 16 },
  saveButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  saveButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  cancelButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#6B7280', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 20 },
  cancelButtonText: { color: '#374151', fontSize: 18, fontWeight: '600' },
  buttonPressed: { opacity: 0.75 },
  buttonDisabled: { opacity: 0.5 },
  notFoundContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 },
  returnButton: { minWidth: 220, minHeight: 58, marginTop: 24, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#2563EB", paddingHorizontal: 20 },
});
