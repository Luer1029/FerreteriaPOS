import { useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, Pressable, ActivityIndicator, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../types/navigation';
import { useCustomers } from '../context/CustomersContext';
import { useAuth } from '../context/AuthContext';
import type { Customer } from '../types/customer';

type Props = NativeStackScreenProps<RootStackParamList, 'Customers'>;

type FilterType = 'all' | 'active' | 'inactive';

export function CustomersScreen({ navigation }: Props) {
  const { customers, loading, error, refreshCustomers, toggleCustomerStatus } = useCustomers();
  const { can } = useAuth();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  const filteredCustomers = useMemo(() => {
    return customers.filter(customer => {
      if (filter === 'active' && !customer.isActive) return false;
      if (filter === 'inactive' && customer.isActive) return false;
      
      if (searchQuery.trim() === '') return true;
      const query = searchQuery.toLowerCase();
      
      return (
        customer.name.toLowerCase().includes(query) ||
        (customer.businessName && customer.businessName.toLowerCase().includes(query)) ||
        (customer.phone && customer.phone.toLowerCase().includes(query)) ||
        (customer.email && customer.email.toLowerCase().includes(query)) ||
        (customer.taxId && customer.taxId.toLowerCase().includes(query))
      );
    });
  }, [customers, searchQuery, filter]);

  const handleToggleStatus = async (customer: Customer) => {
    if (actionInProgress) return;
    setActionInProgress(customer.id);
    try {
      await toggleCustomerStatus(customer.id, !customer.isActive);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'No fue posible cambiar el estado del cliente.');
    } finally {
      setActionInProgress(null);
    }
  };

  const renderItem = ({ item }: { item: Customer }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardInfo}>
          <Text style={styles.customerName}>{item.name}</Text>
          {item.businessName ? <Text style={styles.customerBusiness}>{item.businessName}</Text> : null}
          <View style={styles.tagsRow}>
            <View style={[styles.statusTag, item.isActive ? styles.statusActive : styles.statusInactive]}>
              <Text style={[styles.statusText, item.isActive ? styles.statusTextActive : styles.statusTextInactive]}>
                {item.isActive ? 'Activo' : 'Inactivo'}
              </Text>
            </View>
            {item.taxId ? <Text style={styles.infoText}>RFC: {item.taxId}</Text> : null}
            {item.phone ? <Text style={styles.infoText}>Tel: {item.phone}</Text> : null}
            {item.email ? <Text style={styles.infoText}>{item.email}</Text> : null}
          </View>
        </View>
      </View>
      <View style={styles.cardActions}>
        <Pressable
          style={[styles.actionBtn, styles.viewBtn]}
          onPress={() => navigation.navigate('CustomerDetail', { customerId: item.id })}
        >
          <Text style={styles.viewBtnText}>Ver</Text>
        </Pressable>
        {can('manage_customers') && (
          <Pressable
            style={[styles.actionBtn, styles.editBtn]}
            onPress={() => navigation.navigate('EditCustomer', { customerId: item.id })}
          >
            <Text style={styles.editBtnText}>Editar</Text>
          </Pressable>
        )}
        {can('manage_customers') && (
          <Pressable
            style={[styles.actionBtn, item.isActive ? styles.deactivateBtn : styles.activateBtn]}
            onPress={() => handleToggleStatus(item)}
            disabled={actionInProgress === item.id}
          >
            {actionInProgress === item.id ? (
              <ActivityIndicator color={item.isActive ? '#DC2626' : '#16A34A'} size="small" />
            ) : (
              <Text style={item.isActive ? styles.deactivateBtnText : styles.activateBtnText}>
                {item.isActive ? 'Desactivar' : 'Activar'}
              </Text>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Clientes</Text>
          {can('manage_customers') && (
            <Pressable style={styles.addButton} onPress={() => navigation.navigate('AddCustomer')}>
              <Text style={styles.addButtonText}>Agregar cliente</Text>
            </Pressable>
          )}
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre, RFC, teléfono..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <View style={styles.filterContainer}>
          <Pressable
            style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>Todos</Text>
          </Pressable>
          <Pressable
            style={[styles.filterChip, filter === 'active' && styles.filterChipActive]}
            onPress={() => setFilter('active')}
          >
            <Text style={[styles.filterText, filter === 'active' && styles.filterTextActive]}>Activos</Text>
          </Pressable>
          <Pressable
            style={[styles.filterChip, filter === 'inactive' && styles.filterChipActive]}
            onPress={() => setFilter('inactive')}
          >
            <Text style={[styles.filterText, filter === 'inactive' && styles.filterTextActive]}>Inactivos</Text>
          </Pressable>
        </View>
      </View>

      {loading && customers.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={refreshCustomers}>
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredCustomers}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No se encontraron clientes.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EEF0F3' },
  header: { backgroundColor: '#FFFFFF', padding: 24, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827' },
  addButton: { backgroundColor: '#2563EB', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  addButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  searchInput: { backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, marginBottom: 16 },
  filterContainer: { flexDirection: 'row', gap: 12 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  filterChipActive: { backgroundColor: '#DBEAFE', borderColor: '#93C5FD' },
  filterText: { color: '#4B5563', fontSize: 14, fontWeight: '500' },
  filterTextActive: { color: '#1D4ED8', fontWeight: '600' },
  listContainer: { padding: 24, gap: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 2 },
  cardHeader: { marginBottom: 16 },
  cardInfo: { flex: 1 },
  customerName: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  customerBusiness: { fontSize: 16, color: '#4B5563', marginBottom: 8 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  statusTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusActive: { backgroundColor: '#DCFCE7' },
  statusInactive: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 12, fontWeight: '600' },
  statusTextActive: { color: '#166534' },
  statusTextInactive: { color: '#991B1B' },
  infoText: { fontSize: 14, color: '#6B7280' },
  cardActions: { flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 16 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', borderWidth: 1 },
  viewBtn: { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' },
  viewBtnText: { color: '#374151', fontSize: 15, fontWeight: '600' },
  editBtn: { backgroundColor: '#FEF9C3', borderColor: '#FEF08A' },
  editBtnText: { color: '#854D0E', fontSize: 15, fontWeight: '600' },
  deactivateBtn: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  deactivateBtnText: { color: '#DC2626', fontSize: 15, fontWeight: '600' },
  activateBtn: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  activateBtnText: { color: '#16A34A', fontSize: 15, fontWeight: '600' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  errorText: { color: '#DC2626', fontSize: 16, textAlign: 'center', marginBottom: 16 },
  retryButton: { backgroundColor: '#2563EB', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  emptyContainer: { alignItems: 'center', padding: 48 },
  emptyText: { color: '#6B7280', fontSize: 16 },
});
