import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';
import { activateUser, deactivateUser, getAllUsers } from '../database/userRepository';
import type { RootStackParamList } from '../types/navigation';
import type { User, UserRole } from '../types/user';

type Props = NativeStackScreenProps<RootStackParamList, 'Users'>;

export function UsersScreen({ navigation }: Props) {
  const { can, currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAllUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'No se pudieron cargar los usuarios');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!can('manage_users')) {
        navigation.replace('Dashboard');
        return;
      }
      void loadUsers();
    }, [can, navigation, loadUsers])
  );

  const toggleStatus = async (user: User) => {
    if (user.id === currentUser?.id) {
      Alert.alert('No permitido', 'No puedes desactivar tu propio usuario.');
      return;
    }
    
    Alert.alert(
      user.isActive ? 'Desactivar usuario' : 'Activar usuario',
      `¿Estás seguro de que deseas ${user.isActive ? 'desactivar' : 'activar'} a ${user.name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Confirmar', 
          style: user.isActive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              if (user.isActive) {
                await deactivateUser(user.id);
              } else {
                await activateUser(user.id);
              }
              await loadUsers();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'No se pudo cambiar el estado');
            }
          }
        },
      ]
    );
  };

  const roleLabels: Record<UserRole, string> = {
    admin: 'Administrador',
    cashier: 'Cajero',
    inventory: 'Inventario'
  };

  const filteredUsers = users.filter(u => {
    const s = search.toLowerCase();
    if (s && !u.name.toLowerCase().includes(s) && !u.username.toLowerCase().includes(s)) return false;
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter === 'active' && !u.isActive) return false;
    if (statusFilter === 'inactive' && u.isActive) return false;
    return true;
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Usuarios</Text>
        </View>
        <Pressable style={styles.addButton} onPress={() => navigation.navigate('AddUser')}>
          <Text style={styles.addButtonText}>+ Agregar usuario</Text>
        </Pressable>
      </View>

      <View style={styles.filters}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre o usuario..."
          value={search}
          onChangeText={setSearch}
        />
        <View style={styles.filterGroup}>
          {(['all', 'admin', 'cashier', 'inventory'] as const).map(r => (
            <Pressable 
              key={r} 
              style={[styles.filterChip, roleFilter === r && styles.filterChipActive]}
              onPress={() => setRoleFilter(r as any)}
            >
              <Text style={[styles.filterChipText, roleFilter === r && styles.filterChipTextActive]}>
                {r === 'all' ? 'Todos los roles' : roleLabels[r as UserRole]}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.filterGroup}>
          {(['all', 'active', 'inactive'] as const).map(s => (
            <Pressable 
              key={s} 
              style={[styles.filterChip, statusFilter === s && styles.filterChipActive]}
              onPress={() => setStatusFilter(s)}
            >
              <Text style={[styles.filterChipText, statusFilter === s && styles.filterChipTextActive]}>
                {s === 'all' ? 'Cualquier estado' : s === 'active' ? 'Activos' : 'Inactivos'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {loading ? (
          <ActivityIndicator size="large" style={{ marginTop: 40 }} />
        ) : filteredUsers.length === 0 ? (
          <Text style={styles.emptyText}>No se encontraron usuarios</Text>
        ) : (
          filteredUsers.map(u => (
            <View key={u.id} style={[styles.card, !u.isActive && styles.cardInactive]}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardName}>{u.name}</Text>
                <Text style={styles.cardUsername}>@{u.username}</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleText}>{roleLabels[u.role]}</Text>
                  </View>
                  <View style={[styles.statusBadge, u.isActive ? styles.statusActive : styles.statusInactive]}>
                    <Text style={[styles.statusText, u.isActive ? styles.statusTextActive : styles.statusTextInactive]}>
                      {u.isActive ? 'Activo' : 'Inactivo'}
                    </Text>
                  </View>
                </View>
              </View>
              
              <View style={styles.cardActions}>
                <Pressable style={styles.actionButton} onPress={() => navigation.navigate('EditUser', { userId: u.id })}>
                  <Text style={styles.actionText}>Editar</Text>
                </Pressable>
                <Pressable style={styles.actionButton} onPress={() => navigation.navigate('ChangePassword', { userId: u.id })}>
                  <Text style={styles.actionText}>Contraseña</Text>
                </Pressable>
                <Pressable 
                  style={[styles.actionButton, u.isActive ? styles.actionButtonDanger : styles.actionButtonSuccess]} 
                  onPress={() => toggleStatus(u)}
                >
                  <Text style={[styles.actionText, u.isActive ? styles.actionTextDanger : styles.actionTextSuccess]}>
                    {u.isActive ? 'Desactivar' : 'Activar'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
  },
  addButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  filters: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    gap: 16,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 16,
    backgroundColor: '#F9FAFB',
  },
  filterGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
  },
  filterChipActive: {
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#4B5563',
  },
  filterChipTextActive: {
    color: '#2563EB',
    fontWeight: '600',
  },
  list: {
    padding: 24,
    gap: 16,
  },
  emptyText: {
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 16,
    marginTop: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardInactive: {
    opacity: 0.7,
  },
  cardInfo: {
    flex: 1,
  },
  cardName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  cardUsername: {
    fontSize: 15,
    color: '#6B7280',
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  roleBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: '#ECFDF5',
  },
  statusInactive: {
    backgroundColor: '#FEF2F2',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  statusTextActive: {
    color: '#059669',
  },
  statusTextInactive: {
    color: '#DC2626',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  actionButtonDanger: {
    backgroundColor: '#FEF2F2',
  },
  actionButtonSuccess: {
    backgroundColor: '#ECFDF5',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  actionTextDanger: {
    color: '#DC2626',
  },
  actionTextSuccess: {
    color: '#059669',
  },
});
