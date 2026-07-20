import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { adjustProductStock } from '../database/inventoryRepository';
import type { InventoryMovementType } from '../types/inventoryMovement';
import type { RootStackParamList } from '../types/navigation';
import { formatQuantity, normalizeQuantity, isValidQuantityForProduct } from '../utils/quantity';

type Props = NativeStackScreenProps<RootStackParamList, "AdjustStock">;
type FormErrors = { quantity?: string; reason?: string; general?: string };

const REASON_EXAMPLES = ["Compra a proveedor", "Producto dañado", "Corrección de inventario", "Devolución", "Uso interno"];

export function AdjustStockScreen({ navigation, route }: Props) {
  const { productId } = route.params;
  const { products, refreshProducts } = useProducts();
  const { currentUser } = useAuth();
  const product = products.find((item) => item.id === productId);
  const [movementType, setMovementType] = useState<InventoryMovementType>("entry");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  if (!product) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.title}>Producto no encontrado</Text>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Regresar</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = async () => {
    if (saving) return;
    const nextErrors: FormErrors = {};
    const parsedQuantity = normalizeQuantity(quantity);
    
    if (!quantity.trim() || Number.isNaN(parsedQuantity)) {
      nextErrors.quantity = "Ingresa una cantidad válida.";
    } else {
      const validProductConfig = { unitCode: product.unitCode, minimumSaleQuantity: product.minimumSaleQuantity, quantityStep: product.quantityStep };
      if (movementType !== "adjustment" || parsedQuantity > 0) {
        if (!isValidQuantityForProduct(parsedQuantity, validProductConfig)) {
          nextErrors.quantity = `La cantidad no es válida para la unidad del producto.`;
        }
      }
      
      if (movementType === "adjustment" && parsedQuantity < 0) nextErrors.quantity = "La cantidad no puede ser negativa.";
      if (movementType === "exit" && parsedQuantity > product.stock) nextErrors.quantity = "La salida no puede dejar el stock en negativo.";
    }
    if (!reason.trim()) nextErrors.reason = "El motivo es obligatorio.";
    if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors); return; }

    setSaving(true);
    setErrors({});
    try {
      await adjustProductStock(product.id, movementType, parsedQuantity, reason, currentUser?.id, currentUser?.name);
      await refreshProducts();
      Alert.alert("Existencia actualizada correctamente", "", [
        { text: "Aceptar", onPress: () => navigation.goBack() },
      ]);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : "No fue posible actualizar la existencia.";
      setErrors({ general: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={80} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Ajustar existencia</Text>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productDetail}>Código: {product.barcode}</Text>
          <Text style={styles.currentStock}>Existencia actual: {formatQuantity(product.stock, product.unitCode)}</Text>

          <Text style={styles.label}>Tipo de movimiento</Text>
          <View style={styles.selector}>
            <TypeButton active={movementType === "entry"} label="Entrada" onPress={() => setMovementType("entry")} />
            <TypeButton active={movementType === "exit"} label="Salida" onPress={() => setMovementType("exit")} />
            <TypeButton active={movementType === "adjustment"} label="Ajuste exacto" onPress={() => setMovementType("adjustment")} />
          </View>

          <Text style={styles.label}>Cantidad</Text>
          <TextInput accessibilityLabel="Cantidad" keyboardType="decimal-pad" onChangeText={(value) => { setQuantity(value); setErrors((current) => ({ ...current, quantity: undefined, general: undefined })); }} placeholder="Ingresa la cantidad" placeholderTextColor="#6B7280" style={[styles.input, errors.quantity && styles.inputError]} value={quantity} />
          {errors.quantity && <Text style={styles.errorText}>{errors.quantity}</Text>}

          <Text style={styles.label}>Motivo</Text>
          <TextInput accessibilityLabel="Motivo" onChangeText={(value) => { setReason(value); setErrors((current) => ({ ...current, reason: undefined, general: undefined })); }} placeholder="Escribe el motivo" placeholderTextColor="#6B7280" style={[styles.input, errors.reason && styles.inputError]} value={reason} />
          {errors.reason && <Text style={styles.errorText}>{errors.reason}</Text>}
          <View style={styles.examples}>
            {REASON_EXAMPLES.map((example) => (
              <Pressable key={example} onPress={() => setReason(example)} style={styles.exampleButton}><Text style={styles.exampleText}>{example}</Text></Pressable>
            ))}
          </View>
          {errors.general && <Text style={styles.generalError}>{errors.general}</Text>}

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={handleSave} style={[styles.primaryButton, saving && styles.disabledButton]}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>Guardar movimiento</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => navigation.goBack()} style={styles.cancelButton}><Text style={styles.cancelButtonText}>Cancelar</Text></Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TypeButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.typeButton, active && styles.typeButtonActive]}><Text style={[styles.typeText, active && styles.typeTextActive]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3" },
  scrollContent: { flexGrow: 1, justifyContent: "center", padding: 32 },
  card: { width: "100%", maxWidth: 820, alignSelf: "center", borderRadius: 18, backgroundColor: "#FFFFFF", padding: 32 },
  title: { color: "#1F2937", fontSize: 34, fontWeight: "700" },
  productName: { marginTop: 20, color: "#1F2937", fontSize: 23, fontWeight: "700" },
  productDetail: { marginTop: 6, color: "#6B7280", fontSize: 17 },
  currentStock: { marginTop: 10, color: "#2563EB", fontSize: 20, fontWeight: "700" },
  label: { marginTop: 24, marginBottom: 8, color: "#374151", fontSize: 17, fontWeight: "600" },
  selector: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  typeButton: { minHeight: 50, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 10, paddingHorizontal: 20 },
  typeButtonActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" },
  typeText: { color: "#374151", fontSize: 16, fontWeight: "600" },
  typeTextActive: { color: "#FFFFFF" },
  input: { minHeight: 58, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, color: "#1F2937", fontSize: 18, paddingHorizontal: 16 },
  inputError: { borderColor: "#B91C1C" },
  errorText: { marginTop: 6, color: "#B91C1C", fontSize: 15 },
  examples: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  exampleButton: { borderRadius: 8, backgroundColor: "#E5E7EB", paddingHorizontal: 12, paddingVertical: 9 },
  exampleText: { color: "#4B5563", fontSize: 14 },
  generalError: { marginTop: 20, color: "#B91C1C", fontSize: 16 },
  actions: { marginTop: 30, flexDirection: "row", gap: 16 },
  primaryButton: { flex: 1, minHeight: 58, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: "#2563EB", paddingHorizontal: 20 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 18, fontWeight: "700" },
  cancelButton: { flex: 1, minHeight: 58, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#6B7280", borderRadius: 12 },
  cancelButtonText: { color: "#374151", fontSize: 18, fontWeight: "600" },
  disabledButton: { opacity: 0.5 },
  statusContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 },
});
