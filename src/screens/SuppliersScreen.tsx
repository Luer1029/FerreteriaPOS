import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useSuppliers } from '../context/SuppliersContext';
import type { Supplier } from '../types/supplier';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Suppliers'>;

export function SuppliersScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { suppliers, loading, error, refreshSuppliers, deleteSupplier } = useSuppliers();

  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-MX');
    if (!query) return suppliers;
    return suppliers.filter((s) =>
      [s.businessName, s.contactName, s.phone, s.email, s.taxId].some((value) =>
        value.toLocaleLowerCase('es-MX').includes(query),
      ),
    );
  }, [suppliers, search]);

  const handleDelete = async (supplier: Supplier) => {
    if (deletingId) return;
    setDeletingId(supplier.id);
    try {
      await deleteSupplier(supplier.id);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : 'No fue posible eliminar el proveedor.';
      Alert.alert('Error al eliminar', message);
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (supplier: Supplier) => {
    if (deletingId) return;
    Alert.alert('Eliminar proveedor', `¿Deseas eliminar "${supplier.businessName}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { void handleDelete(supplier); } },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusText}>Cargando proveedores...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => { void refreshSuppliers(); }}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Proveedores</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('AddSupplier')}
            style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}>
            <Text style={styles.addButtonText}>Agregar proveedor</Text>
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel="Buscar proveedores"
          onChangeText={setSearch}
          placeholder="Buscar por nombre, contacto, teléfono, correo o RFC"
          placeholderTextColor="#6B7280"
          style={styles.searchInput}
          value={search}
        />
        <FlatList
          contentContainerStyle={styles.listContent}
          data={filteredSuppliers}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyExtractor={(s) => s.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {suppliers.length === 0 ? 'No hay proveedores registrados' : 'No se encontraron proveedores.'}
            </Text>
          }
          renderItem={({ item }) => (
            <SupplierRow
              supplier={item}
              deleting={deletingId === item.id}
              onDelete={() => confirmDelete(item)}
              onEdit={() => navigation.navigate('EditSupplier', { supplierId: item.id })}
              onView={() => navigation.navigate('SupplierDetail', { supplierId: item.id })}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}

function SupplierRow({ supplier, deleting, onDelete, onEdit, onView }: { supplier: Supplier; deleting: boolean; onDelete: () => void; onEdit: () => void; onView: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardInfo}>
        <Text style={styles.businessName}>{supplier.businessName}</Text>
        {supplier.contactName ? <Text style={styles.detail}>Contacto: {supplier.contactName}</Text> : null}
        {supplier.phone ? <Text style={styles.detail}>Tel: {supplier.phone}</Text> : null}
        {supplier.email ? <Text style={styles.detail}>{supplier.email}</Text> : null}
        {supplier.taxId ? <Text style={styles.detail}>RFC: {supplier.taxId}</Text> : null}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onView}
          style={({ pressed }) => [styles.actionButton, pressed && styles.buttonPressed]}>
          <Text style={styles.actionButtonText}>Ver</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onEdit}
          style={({ pressed }) => [styles.actionButton, pressed && styles.buttonPressed]}>
          <Text style={styles.actionButtonText}>Editar</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={deleting}
          onPress={onDelete}
          style={({ pressed }) => [styles.actionButton, styles.deleteButton, pressed && styles.buttonPressed, deleting && styles.disabledButton]}>
          <Text style={styles.deleteButtonText}>{deleting ? 'Eliminando...' : 'Eliminar'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3', padding: 32 },
  content: { width: '100%', maxWidth: 1100, flex: 1, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24 },
  title: { color: '#1F2937', fontSize: 36, fontWeight: '700' },
  addButton: { minHeight: 56, justifyContent: 'center', borderRadius: 12, backgroundColor: '#2563EB', paddingHorizontal: 24 },
  addButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  searchInput: { minHeight: 58, marginTop: 24, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, backgroundColor: '#FFFFFF', color: '#1F2937', fontSize: 18, paddingHorizontal: 18 },
  listContent: { paddingVertical: 24, paddingBottom: 40 },
  separator: { height: 16 },
  card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 24, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  cardInfo: { flex: 1 },
  businessName: { color: '#1F2937', fontSize: 22, fontWeight: '700' },
  detail: { marginTop: 4, color: '#6B7280', fontSize: 16 },
  actions: { flexDirection: 'row', gap: 10 },
  actionButton: { minWidth: 80, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2563EB', borderRadius: 10, paddingHorizontal: 14 },
  actionButtonText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  deleteButton: { borderColor: '#B91C1C' },
  deleteButtonText: { color: '#B91C1C', fontSize: 15, fontWeight: '600' },
  emptyText: { marginTop: 40, color: '#6B7280', fontSize: 18, textAlign: 'center' },
  buttonPressed: { opacity: 0.75 },
  disabledButton: { opacity: 0.5 },
  statusContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 16, color: '#4B5563', fontSize: 18 },
  errorMessage: { color: '#B91C1C', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  retryButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
