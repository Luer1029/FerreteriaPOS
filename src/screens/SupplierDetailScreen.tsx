import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSuppliers } from '../context/SuppliersContext';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'SupplierDetail'>;

function formatDate(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleDateString('es-MX', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function SupplierDetailScreen({ navigation, route }: Props) {
  const { supplierId } = route.params;
  const { suppliers } = useSuppliers();
  const supplier = suppliers.find((s) => s.id === supplierId);

  if (!supplier) {
    return (
      <View style={styles.notFoundContainer}>
        <Text style={styles.notFoundTitle}>Proveedor no encontrado</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.primaryButtonText}>Regresar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
      showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        <Text style={styles.title}>{supplier.businessName}</Text>

        <View style={styles.card}>
          <DetailRow label="Nombre comercial" value={supplier.businessName} />
          <DetailRow label="Contacto" value={supplier.contactName} />
          <DetailRow label="Teléfono" value={supplier.phone} />
          <DetailRow label="Correo electrónico" value={supplier.email} />
          <DetailRow label="Dirección" value={supplier.address} />
          <DetailRow label="RFC" value={supplier.taxId} />
          <DetailRow label="Notas" value={supplier.notes} />
          <DetailRow label="Fecha de registro" value={formatDate(supplier.createdAt)} />
          <DetailRow label="Última actualización" value={formatDate(supplier.updatedAt)} />
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('EditSupplier', { supplierId: supplier.id })}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed]}>
            <Text style={styles.primaryButtonText}>Editar proveedor</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}>
            <Text style={styles.secondaryButtonText}>Regresar</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  scrollContent: { padding: 32, paddingBottom: 60 },
  content: { width: '100%', maxWidth: 820, alignSelf: 'center' },
  title: { color: '#1F2937', fontSize: 34, fontWeight: '700' },
  card: {
    marginTop: 24, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 24,
    elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6,
  },
  detailRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  detailLabel: { color: '#6B7280', fontSize: 14, fontWeight: '600', marginBottom: 4 },
  detailValue: { color: '#1F2937', fontSize: 18 },
  actions: { marginTop: 28, flexDirection: 'row', gap: 16 },
  primaryButton: {
    flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 20,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  secondaryButton: {
    flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#6B7280', borderRadius: 12, backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
  },
  secondaryButtonText: { color: '#374151', fontSize: 18, fontWeight: '600' },
  buttonPressed: { opacity: 0.75 },
  notFoundContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  notFoundTitle: { color: '#1F2937', fontSize: 34, fontWeight: '700' },
});
