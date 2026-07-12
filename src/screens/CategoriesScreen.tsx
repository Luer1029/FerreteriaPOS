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

import { useCategories } from '../context/CategoriesContext';
import type { Category } from '../types/category';
import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Categories'>;

export function CategoriesScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { categories, loading, error, refreshCategories, deleteCategory } = useCategories();

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-MX');
    if (!query) return categories;
    return categories.filter((cat) =>
      [cat.name, cat.description].some((value) =>
        value.toLocaleLowerCase('es-MX').includes(query),
      ),
    );
  }, [categories, search]);

  const handleDelete = async (category: Category) => {
    if (deletingId) return;
    setDeletingId(category.id);
    try {
      await deleteCategory(category.id);
    } catch (operationError) {
      const message = operationError instanceof Error ? operationError.message : 'No fue posible eliminar la categoría.';
      Alert.alert('Error al eliminar', message);
    } finally {
      setDeletingId(null);
    }
  };

  const confirmDelete = (category: Category) => {
    if (deletingId) return;
    Alert.alert('Eliminar categoría', `¿Deseas eliminar "${category.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => { void handleDelete(category); } },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusText}>Cargando categorías...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => { void refreshCategories(); }}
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
          <Text style={styles.title}>Categorías</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('AddCategory')}
            style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}>
            <Text style={styles.addButtonText}>Agregar categoría</Text>
          </Pressable>
        </View>
        <TextInput
          accessibilityLabel="Buscar categorías"
          onChangeText={setSearch}
          placeholder="Buscar por nombre o descripción"
          placeholderTextColor="#6B7280"
          style={styles.searchInput}
          value={search}
        />
        <FlatList
          contentContainerStyle={styles.listContent}
          data={filteredCategories}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyExtractor={(cat) => cat.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {categories.length === 0 ? 'No hay categorías registradas' : 'No se encontraron categorías.'}
            </Text>
          }
          renderItem={({ item }) => (
            <CategoryRow
              category={item}
              deleting={deletingId === item.id}
              onDelete={() => confirmDelete(item)}
              onEdit={() => navigation.navigate('EditCategory', { categoryId: item.id })}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}

function CategoryRow({ category, deleting, onDelete, onEdit }: { category: Category; deleting: boolean; onDelete: () => void; onEdit: () => void }) {
  return (
    <View style={styles.categoryCard}>
      <View style={styles.categoryInfo}>
        <Text style={styles.categoryName}>{category.name}</Text>
        {category.description ? <Text style={styles.categoryDescription}>{category.description}</Text> : null}
      </View>
      <View style={styles.actions}>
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
  categoryCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, borderRadius: 16, backgroundColor: '#FFFFFF', padding: 24, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  categoryInfo: { flex: 1 },
  categoryName: { color: '#1F2937', fontSize: 22, fontWeight: '700' },
  categoryDescription: { marginTop: 6, color: '#6B7280', fontSize: 16 },
  actions: { flexDirection: 'row', gap: 12 },
  actionButton: { minWidth: 100, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#2563EB', borderRadius: 10, paddingHorizontal: 16 },
  actionButtonText: { color: '#2563EB', fontSize: 16, fontWeight: '600' },
  deleteButton: { borderColor: '#B91C1C' },
  deleteButtonText: { color: '#B91C1C', fontSize: 16, fontWeight: '600' },
  emptyText: { marginTop: 40, color: '#6B7280', fontSize: 18, textAlign: 'center' },
  buttonPressed: { opacity: 0.75 },
  disabledButton: { opacity: 0.5 },
  statusContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF0F3', padding: 32 },
  statusText: { marginTop: 16, color: '#4B5563', fontSize: 18 },
  errorMessage: { color: '#B91C1C', fontSize: 18, textAlign: 'center' },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#2563EB', paddingHorizontal: 20 },
  retryButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
