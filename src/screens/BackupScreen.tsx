import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useDatabaseState } from '../context/DatabaseContext';
import { useCategories } from '../context/CategoriesContext';
import { useProducts } from '../context/ProductsContext';
import { usePurchases } from '../context/PurchasesContext';
import { useSales } from '../context/SalesContext';
import { useSettings } from '../context/SettingsContext';
import { useSuppliers } from '../context/SuppliersContext';
import {
  createDatabaseBackup,
  restoreDatabaseBackup,
  selectBackupFile,
  shareDatabaseBackup,
  validateBackupFile,
} from '../services/backupService';
import type { BackupInfo, RestoreValidationResult } from '../types/backup';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Backup'>;

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('es-MX')} ${d.toLocaleTimeString('es-MX')}`;
}

export function BackupScreen({ navigation }: Props) {
  const { databaseBusy, setDatabaseBusy } = useDatabaseState();
  const { refreshProducts } = useProducts();
  const { refreshCategories } = useCategories();
  const { refreshSuppliers } = useSuppliers();
  const { refreshSettings } = useSettings();
  const { clearCart: clearSalesCart } = useSales();
  const { clearPurchaseCart: clearPurchasesCart } = usePurchases();

  // Crear Respaldo State
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [lastBackup, setLastBackup] = useState<BackupInfo | null>(null);

  // Restaurar Respaldo State
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [validationResult, setValidationResult] = useState<RestoreValidationResult | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [validating, setValidating] = useState(false);

  const handleCreateBackup = async () => {
    if (databaseBusy) return;
    setCreatingBackup(true);
    setDatabaseBusy(true);

    try {
      const backup = await createDatabaseBackup();
      setLastBackup(backup);
      Alert.alert('Éxito', 'Respaldo creado correctamente.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error desconocido al crear respaldo.';
      Alert.alert('Error', msg);
    } finally {
      setCreatingBackup(false);
      setDatabaseBusy(false);
    }
  };

  const handleShareBackup = async () => {
    if (!lastBackup) return;
    try {
      await shareDatabaseBackup(lastBackup.uri);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error al compartir.';
      Alert.alert('Error', msg);
    }
  };

  const handleSelectFile = async () => {
    if (databaseBusy) return;
    try {
      const file = await selectBackupFile();
      if (file) {
        setSelectedFile(file);
        setValidationResult(null);
        setValidating(true);
        
        const result = await validateBackupFile(file.uri);
        setValidationResult(result);
        setValidating(false);
      }
    } catch (error) {
      setValidating(false);
      Alert.alert('Error', 'No se pudo leer el archivo seleccionado.');
    }
  };

  const executeRestore = async () => {
    if (!selectedFile || !validationResult?.valid) return;
    setRestoring(true);
    setDatabaseBusy(true);

    try {
      await restoreDatabaseBackup(selectedFile.uri);
      
      // Limpiar datos temporales de la app
      clearSalesCart();
      clearPurchasesCart();
      
      // Refrescar contextos
      await Promise.all([
        refreshProducts(),
        refreshCategories(),
        refreshSuppliers(),
        refreshSettings()
      ]);

      Alert.alert(
        'Restauración Exitosa',
        'La base de datos ha sido reemplazada. Regresando al panel principal.',
        [{ text: 'Aceptar', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'Dashboard' as any }] }) }]
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error durante la restauración.';
      Alert.alert('Error crítico', msg);
    } finally {
      setRestoring(false);
      setDatabaseBusy(false);
    }
  };

  const handleRestoreBackup = () => {
    if (databaseBusy || !validationResult?.valid) return;

    Alert.alert(
      '¿Deseas reemplazar toda la información actual?',
      'Esta acción borrará la información actual de la aplicación.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Advertencia final',
              'Esta acción no se puede deshacer. Confirma nuevamente para restaurar.',
              [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Restaurar', style: 'destructive', onPress: executeRestore }
              ]
            );
          }
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {databaseBusy && (
        <View style={styles.busyOverlay}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.busyText}>Procesando base de datos...</Text>
        </View>
      )}

      <Text style={styles.title}>Respaldo y restauración</Text>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>• El respaldo incluye toda la información de la aplicación.</Text>
        <Text style={styles.infoText}>• Guárdalo fuera de la tablet para mayor seguridad.</Text>
        <Text style={styles.infoText}>• No cierres la aplicación durante la restauración.</Text>
      </View>

      {/* CREAR RESPALDO */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Crear respaldo</Text>
        <Text style={styles.description}>
          Genera una copia de seguridad de toda la base de datos (productos, ventas, compras y configuración).
        </Text>

        <Pressable
          style={[styles.button, creatingBackup && styles.buttonDisabled]}
          onPress={handleCreateBackup}
          disabled={creatingBackup || databaseBusy}
        >
          {creatingBackup ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Crear respaldo</Text>
          )}
        </Pressable>

        {lastBackup && (
          <View style={styles.backupDetails}>
            <Text style={styles.detailTitle}>Último respaldo (sesión actual):</Text>
            <Text style={styles.detailText}>Nombre: {lastBackup.fileName}</Text>
            <Text style={styles.detailText}>Fecha: {formatDate(lastBackup.createdAt)}</Text>
            <Text style={styles.detailText}>Tamaño: {formatBytes(lastBackup.size)}</Text>

            <Pressable
              style={styles.shareButton}
              onPress={handleShareBackup}
              disabled={databaseBusy}
            >
              <Text style={styles.shareButtonText}>Compartir respaldo</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* RESTAURAR RESPALDO */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Restaurar respaldo</Text>
        
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            Restaurar un respaldo reemplazará toda la información actual de la aplicación.
          </Text>
        </View>

        <Pressable
          style={styles.outlineButton}
          onPress={handleSelectFile}
          disabled={databaseBusy || restoring}
        >
          <Text style={styles.outlineButtonText}>Seleccionar archivo de respaldo</Text>
        </Pressable>

        {selectedFile && (
          <View style={styles.fileDetails}>
            <Text style={styles.detailText}>Archivo seleccionado: {selectedFile.name}</Text>
            <Text style={styles.detailText}>Tamaño: {formatBytes(selectedFile.size ?? 0)}</Text>

            {validating && (
              <View style={styles.validationRow}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={styles.validatingText}>Validando archivo...</Text>
              </View>
            )}

            {!validating && validationResult && (
              <View style={[styles.validationResult, validationResult.valid ? styles.validationSuccess : styles.validationError]}>
                <Text style={[styles.validationResultText, validationResult.valid ? styles.textSuccess : styles.textError]}>
                  {validationResult.valid ? '✅ Respaldo válido' : '❌ Respaldo no válido'}
                </Text>
                {!validationResult.valid && validationResult.error && (
                  <Text style={styles.errorReason}>{validationResult.error}</Text>
                )}
              </View>
            )}
          </View>
        )}

        <Pressable
          style={[
            styles.restoreButton,
            (!validationResult?.valid || databaseBusy || restoring) && styles.buttonDisabled
          ]}
          onPress={handleRestoreBackup}
          disabled={!validationResult?.valid || databaseBusy || restoring}
        >
          {restoring ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Restaurar respaldo</Text>
          )}
        </Pressable>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  content: { padding: 24, paddingBottom: 60, maxWidth: 800, width: '100%', alignSelf: 'center' },
  title: { fontSize: 32, fontWeight: '700', color: '#1F2937', marginBottom: 20 },
  
  infoBox: { backgroundColor: '#E0E7FF', padding: 16, borderRadius: 12, marginBottom: 24, borderWidth: 1, borderColor: '#C7D2FE' },
  infoText: { color: '#3730A3', fontSize: 15, marginBottom: 4, fontWeight: '500' },
  
  section: { backgroundColor: '#FFFFFF', padding: 24, borderRadius: 16, marginBottom: 24, elevation: 1 },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#1F2937', marginBottom: 10 },
  description: { color: '#4B5563', fontSize: 16, marginBottom: 20 },
  
  button: { backgroundColor: '#2563EB', height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  
  backupDetails: { marginTop: 24, backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  detailTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginBottom: 8 },
  detailText: { fontSize: 15, color: '#4B5563', marginBottom: 4 },
  
  shareButton: { marginTop: 16, backgroundColor: '#10B981', height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  shareButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  
  warningBox: { backgroundColor: '#FEF2F2', padding: 16, borderRadius: 12, marginBottom: 20, borderWidth: 1, borderColor: '#FECACA' },
  warningText: { color: '#B91C1C', fontSize: 15, fontWeight: '600' },
  
  outlineButton: { height: 48, borderRadius: 8, borderWidth: 2, borderColor: '#2563EB', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  outlineButtonText: { color: '#2563EB', fontSize: 16, fontWeight: '700' },
  
  fileDetails: { marginBottom: 20, backgroundColor: '#F9FAFB', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  validationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  validatingText: { marginLeft: 8, color: '#2563EB', fontSize: 15, fontWeight: '500' },
  
  validationResult: { marginTop: 12, padding: 12, borderRadius: 8, borderWidth: 1 },
  validationSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  validationError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  validationResultText: { fontSize: 16, fontWeight: '700' },
  textSuccess: { color: '#059669' },
  textError: { color: '#DC2626' },
  errorReason: { marginTop: 8, color: '#B91C1C', fontSize: 14 },
  
  restoreButton: { backgroundColor: '#DC2626', height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  
  busyOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255, 255, 255, 0.8)', zIndex: 999, justifyContent: 'center', alignItems: 'center' },
  busyText: { marginTop: 16, color: '#2563EB', fontSize: 18, fontWeight: '700' }
});
