import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { UNITS_ARRAY, getUnit } from '../constants/unitsOfMeasure';
import { useCategories } from '../context/CategoriesContext';
import { useProducts } from '../context/ProductsContext';
import { getProductByBarcode } from '../database/productRepository';
import type { RootStackParamList } from '../types/navigation';
import type { UnitCode } from '../types/unitOfMeasure';

type Props = NativeStackScreenProps<RootStackParamList, "EditProduct">;

type FormValues = {
  name: string;
  barcode: string;
  costPrice: string;
  price: string;
  stock: string;
  category: string;
  unitCode: UnitCode;
  minimumSaleQuantity: string;
  quantityStep: string;
};

type FormErrors = Partial<Record<keyof FormValues, string>>;

export function EditProductScreen({ navigation, route }: Props) {
  const { productId } = route.params;
  const { products, updateProduct } = useProducts();
  const { categories, refreshCategories } = useCategories();
  const product = products.find((item) => item.id === productId);

  const [values, setValues] = useState<FormValues>(() => ({
    name: product?.name ?? "",
    barcode: product?.barcode ?? "",
    costPrice: product?.costPrice.toString() ?? "0",
    price: product?.price.toString() ?? "",
    stock: product?.stock.toString() ?? "",
    category: product?.category ?? "",
    unitCode: product?.unitCode ?? "piece",
    minimumSaleQuantity: product?.minimumSaleQuantity?.toString() ?? "1",
    quantityStep: product?.quantityStep?.toString() ?? "1",
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [unitModalVisible, setUnitModalVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshCategories();
    }, [refreshCategories]),
  );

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

  const costPriceNum = Number(values.costPrice.replace(",", ".")) || 0;
  const priceNum = Number(values.price.replace(",", ".")) || 0;
  const showCostWarning = values.costPrice.trim() !== '' && values.price.trim() !== '' && costPriceNum > 0 && priceNum > 0 && priceNum < costPriceNum;

  const handleSave = async () => {
    const nextErrors: FormErrors = {};
    const price = Number(values.price.replace(",", "."));
    const costPrice = values.costPrice.trim() ? Number(values.costPrice.replace(",", ".")) : 0;
    const stock = Number(values.stock);
    const barcode = values.barcode.trim();
    const minSale = Number(values.minimumSaleQuantity.replace(",", "."));
    const step = Number(values.quantityStep.replace(",", "."));
    const unit = getUnit(values.unitCode);

    if (!values.name.trim()) nextErrors.name = "El nombre es obligatorio.";
    if (!barcode) nextErrors.barcode = "El código de barras es obligatorio.";
    if (values.costPrice.trim() && (!Number.isFinite(costPrice) || costPrice < 0)) nextErrors.costPrice = "El costo debe ser 0 o mayor.";
    if (!values.price.trim() || !Number.isFinite(price) || price <= 0) nextErrors.price = "El precio debe ser mayor que 0.";
    if (!values.stock.trim() || !Number.isFinite(stock) || stock < 0) nextErrors.stock = "La existencia no puede ser negativa.";
    if (!values.category.trim()) nextErrors.category = "La categoría es obligatoria.";

    if (!Number.isFinite(minSale) || minSale <= 0) {
      nextErrors.minimumSaleQuantity = "Debe ser mayor que 0.";
    } else if (!unit.allowsDecimals && !Number.isInteger(minSale)) {
      nextErrors.minimumSaleQuantity = "Debe ser un número entero.";
    }

    if (!Number.isFinite(step) || step <= 0) {
      nextErrors.quantityStep = "Debe ser mayor que 0.";
    } else if (!unit.allowsDecimals && !Number.isInteger(step)) {
      nextErrors.quantityStep = "Debe ser un número entero.";
    }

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
        costPrice,
        stock,
        category: values.category.trim(),
        unitCode: values.unitCode,
        minimumSaleQuantity: minSale,
        quantityStep: step,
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
            error={errors.costPrice}
            keyboardType="decimal-pad"
            label="Costo de compra"
            onChangeText={(value) => updateValue("costPrice", value)}
            value={values.costPrice}
          />
          <FormField
            error={errors.price}
            keyboardType="decimal-pad"
            label="Precio de venta"
            onChangeText={(value) => updateValue("price", value)}
            value={values.price}
          />
          {showCostWarning && (
            <Text style={styles.warningText}>⚠ El precio de venta es menor al costo de compra.</Text>
          )}
          <FormField
            error={errors.stock}
            keyboardType="decimal-pad"
            label="Existencia"
            onChangeText={(value) => updateValue("stock", value)}
            value={values.stock}
          />

          {/* ── Unit selector ── */}
          <View style={styles.field}>
            <Text style={styles.label}>Unidad de venta</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setUnitModalVisible(true)}
              style={styles.selectorButton}>
              <Text style={styles.selectorText}>
                {getUnit(values.unitCode).name} ({getUnit(values.unitCode).abbreviation})
              </Text>
            </Pressable>
            <Text style={styles.helperText}>
              Ejemplo {getUnit(values.unitCode).allowsDecimals ? "Metro: Mínimo 0.1, incremento 0.1" : "Pieza: Mínimo 1, incremento 1"}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1 }}>
              <FormField
                error={errors.minimumSaleQuantity}
                keyboardType="decimal-pad"
                label="Mínimo de venta"
                onChangeText={(value) => updateValue("minimumSaleQuantity", value)}
                value={values.minimumSaleQuantity}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FormField
                error={errors.quantityStep}
                keyboardType="decimal-pad"
                label="Incremento"
                onChangeText={(value) => updateValue("quantityStep", value)}
                value={values.quantityStep}
              />
            </View>
          </View>

          {/* ── Category selector ── */}
          <View style={styles.field}>
            <Text style={styles.label}>Categoría</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCategoryModalVisible(true)}
              style={[styles.selectorButton, errors.category && styles.inputError]}>
              <Text style={[styles.selectorText, !values.category && styles.selectorPlaceholder]}>
                {values.category || 'Selecciona una categoría'}
              </Text>
            </Pressable>
            {errors.category && <Text style={styles.errorText}>{errors.category}</Text>}
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('AddCategory')}
              style={({ pressed }) => [styles.newCategoryLink, pressed && styles.buttonPressed]}>
              <Text style={styles.newCategoryLinkText}>+ Nueva categoría</Text>
            </Pressable>
          </View>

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

      {/* ── Category picker modal ── */}
      <Modal
        animationType="slide"
        onRequestClose={() => setCategoryModalVisible(false)}
        transparent
        visible={categoryModalVisible}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar categoría</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCategoryModalVisible(false)}
                style={({ pressed }) => [pressed && styles.buttonPressed]}>
                <Text style={styles.modalClose}>Cerrar</Text>
              </Pressable>
            </View>
            {categories.length === 0 ? (
              <View style={styles.modalEmpty}>
                <Text style={styles.modalEmptyText}>No hay categorías registradas.</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setCategoryModalVisible(false); navigation.navigate('AddCategory'); }}
                  style={({ pressed }) => [styles.modalAddButton, pressed && styles.buttonPressed]}>
                  <Text style={styles.modalAddButtonText}>Crear categoría</Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                data={categories}
                ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
                keyExtractor={(cat) => cat.id}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => { updateValue('category', item.name); setCategoryModalVisible(false); }}
                    style={({ pressed }) => [styles.modalItem, values.category === item.name && styles.modalItemActive, pressed && styles.buttonPressed]}>
                    <Text style={[styles.modalItemText, values.category === item.name && styles.modalItemTextActive]}>{item.name}</Text>
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ── Unit picker modal ── */}
      <Modal
        animationType="slide"
        onRequestClose={() => setUnitModalVisible(false)}
        transparent
        visible={unitModalVisible}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar unidad</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setUnitModalVisible(false)}
                style={({ pressed }) => [pressed && styles.buttonPressed]}>
                <Text style={styles.modalClose}>Cerrar</Text>
              </Pressable>
            </View>
            <FlatList
              data={UNITS_ARRAY}
              ItemSeparatorComponent={() => <View style={styles.modalSeparator} />}
              keyExtractor={(unit) => unit.code}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setValues((curr) => ({
                      ...curr,
                      unitCode: item.code,
                      minimumSaleQuantity: item.allowsDecimals ? '0.1' : '1',
                      quantityStep: item.allowsDecimals ? '0.1' : '1'
                    }));
                    setUnitModalVisible(false);
                  }}
                  style={({ pressed }) => [styles.modalItem, values.unitCode === item.code && styles.modalItemActive, pressed && styles.buttonPressed]}>
                  <Text style={[styles.modalItemText, values.unitCode === item.code && styles.modalItemTextActive]}>{item.name} ({item.abbreviation})</Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

type FormFieldProps = {
  error?: string;
  keyboardType?: import('react-native').KeyboardTypeOptions;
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
  warningText: { marginTop: 4, color: '#D97706', fontSize: 15, fontWeight: '600' },
  helperText: { marginTop: 4, color: '#6B7280', fontSize: 14 },
  actions: { marginTop: 32, flexDirection: 'row', gap: 16 },
  saveButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  saveButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  cancelButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#6B7280', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 20 },
  cancelButtonText: { color: '#374151', fontSize: 18, fontWeight: '600' },
  buttonPressed: { opacity: 0.75 },
  buttonDisabled: { opacity: 0.5 },
  notFoundContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 },
  returnButton: { minWidth: 220, minHeight: 58, marginTop: 24, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#2563EB", paddingHorizontal: 20 },
  /* Category selector */
  selectorButton: { minHeight: 58, justifyContent: 'center', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 16 },
  selectorText: { color: '#1F2937', fontSize: 18 },
  selectorPlaceholder: { color: '#6B7280' },
  newCategoryLink: { marginTop: 8, alignSelf: 'flex-start' },
  newCategoryLinkText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  /* Modal */
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: { maxHeight: '60%', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#FFFFFF', paddingBottom: 32 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  modalTitle: { color: '#1F2937', fontSize: 22, fontWeight: '700' },
  modalClose: { color: '#2563EB', fontSize: 17, fontWeight: '600' },
  modalItem: { paddingVertical: 16, paddingHorizontal: 20 },
  modalItemActive: { backgroundColor: '#EFF6FF' },
  modalItemText: { color: '#1F2937', fontSize: 18 },
  modalItemTextActive: { color: '#2563EB', fontWeight: '700' },
  modalSeparator: { height: 1, backgroundColor: '#F3F4F6' },
  modalEmpty: { alignItems: 'center', padding: 32 },
  modalEmptyText: { color: '#6B7280', fontSize: 17, textAlign: 'center' },
  modalAddButton: { minHeight: 48, marginTop: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#2563EB', paddingHorizontal: 24 },
  modalAddButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
