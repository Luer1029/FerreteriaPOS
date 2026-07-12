import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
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
import { useSettings } from '../context/SettingsContext';
import type { RootStackParamList } from '../types/navigation';
import type { StoreSettings } from '../types/storeSettings';

export function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { settings, loading, error, refreshSettings, updateSettings } = useSettings();
  const { can, currentUser } = useAuth();

  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [currency, setCurrency] = useState('');
  const [lowStockLimit, setLowStockLimit] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && settings) {
      setBusinessName(settings.businessName);
      setOwnerName(settings.ownerName);
      setPhone(settings.phone);
      setAddress(settings.address);
      setTaxId(settings.taxId);
      setTicketMessage(settings.ticketMessage);
      setCurrency(settings.currency);
      setLowStockLimit(String(settings.lowStockLimit));
    }
  }, [loading, settings]);

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusMessage}>Cargando configuración...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => { void refreshSettings(); }}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  const handleSave = async () => {
    if (saving) return;

    const trimmedName = businessName.trim();
    const trimmedCurrency = currency.trim();
    const parsedLimit = parseInt(lowStockLimit, 10);

    if (!trimmedName) {
      Alert.alert('Campo obligatorio', 'El nombre del negocio es obligatorio.');
      return;
    }
    if (!trimmedCurrency) {
      Alert.alert('Campo obligatorio', 'La moneda es obligatoria.');
      return;
    }
    if (isNaN(parsedLimit) || !Number.isInteger(parsedLimit) || parsedLimit < 0) {
      Alert.alert('Valor inválido', 'El límite de stock bajo debe ser un número entero mayor o igual a 0.');
      return;
    }

    setSaving(true);
    try {
      const updatedSettings: StoreSettings = {
        id: settings.id,
        businessName: trimmedName,
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        taxId: taxId.trim(),
        ticketMessage: ticketMessage.trim(),
        currency: trimmedCurrency,
        lowStockLimit: parsedLimit,
        updatedAt: new Date().toISOString(),
      };
      await updateSettings(updatedSettings);
      Alert.alert('Listo', 'Configuración guardada correctamente.');
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'No fue posible guardar la configuración.';
      Alert.alert('Error al guardar', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <Text style={styles.title}>Configuración</Text>

          {/* ── Formulario ── */}
          {can('manage_settings') && (
            <>
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Datos del negocio</Text>

            <Text style={styles.label}>Nombre del negocio *</Text>
            <TextInput
              accessibilityLabel="Nombre del negocio"
              onChangeText={setBusinessName}
              placeholder="Ej. Ferretería El Tornillo"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={businessName}
            />

            <Text style={styles.label}>Nombre del propietario</Text>
            <TextInput
              accessibilityLabel="Nombre del propietario"
              onChangeText={setOwnerName}
              placeholder="Nombre completo"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={ownerName}
            />

            <Text style={styles.label}>Teléfono</Text>
            <TextInput
              accessibilityLabel="Teléfono"
              keyboardType="phone-pad"
              onChangeText={setPhone}
              placeholder="Ej. 614 123 4567"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={phone}
            />

            <Text style={styles.label}>Dirección</Text>
            <TextInput
              accessibilityLabel="Dirección"
              multiline
              numberOfLines={2}
              onChangeText={setAddress}
              placeholder="Dirección del negocio"
              placeholderTextColor="#9CA3AF"
              style={[styles.input, styles.multilineInput]}
              value={address}
            />

            <Text style={styles.label}>RFC</Text>
            <TextInput
              accessibilityLabel="RFC"
              autoCapitalize="characters"
              onChangeText={setTaxId}
              placeholder="Ej. XAXX010101000"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={taxId}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ticket de venta</Text>

            <Text style={styles.label}>Mensaje para ticket</Text>
            <TextInput
              accessibilityLabel="Mensaje para ticket"
              multiline
              numberOfLines={2}
              onChangeText={setTicketMessage}
              placeholder="Ej. Gracias por su compra"
              placeholderTextColor="#9CA3AF"
              style={[styles.input, styles.multilineInput]}
              value={ticketMessage}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Preferencias</Text>

            <Text style={styles.label}>Moneda *</Text>
            <TextInput
              accessibilityLabel="Moneda"
              editable={false}
              style={[styles.input, styles.disabledInput]}
              value={currency}
            />

            <Text style={styles.label}>Límite de stock bajo *</Text>
            <TextInput
              accessibilityLabel="Límite de stock bajo"
              keyboardType="number-pad"
              onChangeText={setLowStockLimit}
              placeholder="Ej. 5"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
              value={lowStockLimit}
            />
            <Text style={styles.hint}>
              Los productos con existencia igual o menor a este número se marcarán como "Stock bajo".
            </Text>
          </View>

          {/* ── Botón guardar ── */}
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => { void handleSave(); }}
            style={({ pressed }) => [
              styles.saveButton,
              pressed && styles.buttonPressed,
              saving && styles.disabledButton,
            ]}>
            {saving
              ? <ActivityIndicator color="#FFFFFF" size="small" />
              : <Text style={styles.saveButtonText}>Guardar configuración</Text>
            }
              </Pressable>
            </>
          )}

          {/* ── Administrar categorías y proveedores ── */}
          {(can('view_categories') || can('view_suppliers')) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Catálogo</Text>
            {can('view_categories') && (
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate('Categories')}
                style={({ pressed }) => [styles.categoriesButton, pressed && styles.buttonPressed]}>
                <Text style={styles.categoriesButtonText}>Administrar categorías</Text>
                <Text style={styles.categoriesHint}>Agrega, edita o elimina categorías de productos</Text>
              </Pressable>
            )}
            {can('view_suppliers') && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('Suppliers')}
              style={({ pressed }) => [styles.categoriesButton, { marginTop: 14 }, pressed && styles.buttonPressed]}>
              <Text style={styles.categoriesButtonText}>Administrar proveedores</Text>
              <Text style={styles.categoriesHint}>Registra y consulta proveedores del negocio</Text>
            </Pressable>
            )}
          </View>
          )}

          {/* ── Cuenta y Usuarios ── */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Cuenta y Usuarios</Text>
            {currentUser && (
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate('ChangePassword', { userId: currentUser.id })}
                style={({ pressed }) => [styles.categoriesButton, pressed && styles.buttonPressed]}>
                <Text style={styles.categoriesButtonText}>Cambiar mi contraseña</Text>
                <Text style={styles.categoriesHint}>Actualiza tu contraseña de acceso</Text>
              </Pressable>
            )}
            {can('manage_users') && (
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate('Users')}
                style={({ pressed }) => [styles.categoriesButton, { marginTop: 14 }, pressed && styles.buttonPressed]}>
                <Text style={styles.categoriesButtonText}>Administrar usuarios</Text>
                <Text style={styles.categoriesHint}>Agrega, edita y asigna roles a los empleados</Text>
              </Pressable>
            )}
          </View>

          {can('manage_backups') && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sistema</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('Backup')}
              style={({ pressed }) => [styles.categoriesButton, pressed && styles.buttonPressed]}>
              <Text style={styles.categoriesButtonText}>Respaldo y restauración</Text>
              <Text style={styles.categoriesHint}>Protege y recupera la información del sistema</Text>
            </Pressable>
          </View>
          )}

          {/* ── Vista previa del ticket ── */}
          {can('manage_settings') && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vista previa del ticket</Text>
            <View style={styles.ticketPreview}>
              <View style={styles.ticketLine} />
              <Text style={styles.ticketBusinessName}>
                {businessName.trim() || 'Nombre del negocio'}
              </Text>
              <View style={styles.ticketLine} />
              {phone.trim() ? (
                <Text style={styles.ticketText}>Tel: {phone.trim()}</Text>
              ) : null}
              {address.trim() ? (
                <Text style={styles.ticketText}>{address.trim()}</Text>
              ) : null}
              {taxId.trim() ? (
                <Text style={styles.ticketText}>RFC: {taxId.trim()}</Text>
              ) : null}
              {(phone.trim() || address.trim() || taxId.trim()) ? (
                <View style={styles.ticketLine} />
              ) : null}
              <Text style={styles.ticketItemHeader}>
                {'Cant.   Descripción          Total'}
              </Text>
              <Text style={styles.ticketItem}>
                {'  2     Tornillo 1/4"      $25.00'}
              </Text>
              <Text style={styles.ticketItem}>
                {'  1     Martillo 16oz      $189.00'}
              </Text>
              <View style={styles.ticketLine} />
              <Text style={styles.ticketTotal}>TOTAL: $214.00</Text>
              <View style={styles.ticketLine} />
              <Text style={styles.ticketFooter}>
                {ticketMessage.trim() || 'Gracias por su compra'}
              </Text>
            </View>
          </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  scrollContent: {
    paddingHorizontal: 32,
    paddingVertical: 32,
    paddingBottom: 60,
  },
  content: {
    width: '100%',
    maxWidth: 700,
    alignSelf: 'center',
  },
  title: {
    color: '#1F2937',
    fontSize: 36,
    fontWeight: '700',
  },
  section: {
    marginTop: 28,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 24,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  sectionTitle: {
    marginBottom: 18,
    color: '#1F2937',
    fontSize: 22,
    fontWeight: '700',
  },
  label: {
    marginTop: 14,
    marginBottom: 6,
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#F9FAFB',
    color: '#1F2937',
    fontSize: 17,
    paddingHorizontal: 16,
  },
  multilineInput: {
    minHeight: 80,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
  disabledInput: {
    backgroundColor: '#E5E7EB',
    color: '#6B7280',
  },
  hint: {
    marginTop: 6,
    color: '#6B7280',
    fontSize: 14,
  },
  saveButton: {
    minHeight: 56,
    marginTop: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#2563EB',
    paddingHorizontal: 24,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.75,
  },
  disabledButton: {
    opacity: 0.6,
  },
  /* Ticket preview */
  ticketPreview: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    backgroundColor: '#FFFDF5',
    padding: 20,
  },
  ticketBusinessName: {
    marginVertical: 8,
    color: '#1F2937',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  ticketText: {
    marginVertical: 2,
    color: '#374151',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'center',
  },
  ticketItemHeader: {
    marginTop: 6,
    color: '#6B7280',
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  ticketItem: {
    color: '#374151',
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  ticketTotal: {
    marginVertical: 6,
    color: '#1F2937',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    textAlign: 'right',
  },
  ticketFooter: {
    marginTop: 6,
    color: '#4B5563',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  ticketLine: {
    height: 1,
    marginVertical: 6,
    backgroundColor: '#D1D5DB',
  },
  /* Status states */
  statusContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF0F3',
    padding: 32,
  },
  statusMessage: {
    marginTop: 16,
    color: '#4B5563',
    fontSize: 18,
  },
  errorMessage: {
    color: '#B91C1C',
    fontSize: 18,
    textAlign: 'center',
  },
  retryButton: {
    minWidth: 180,
    minHeight: 52,
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  categoriesButton: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    padding: 20,
  },
  categoriesButtonText: {
    color: '#2563EB',
    fontSize: 18,
    fontWeight: '700',
  },
  categoriesHint: {
    marginTop: 6,
    color: '#6B7280',
    fontSize: 14,
  },
});
