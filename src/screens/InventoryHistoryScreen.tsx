import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { getInventoryMovements } from '../database/inventoryRepository';
import type { InventoryMovement, InventoryMovementType } from '../types/inventoryMovement';
import { formatQuantity } from '../utils/quantity';

type HistoryFilter = 'all' | InventoryMovementType;

export function InventoryHistoryScreen() {
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMovements(await getInventoryMovements());
    } catch (operationError) {
      setError(operationError instanceof Error ? operationError.message : "No fue posible cargar el historial.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadMovements(); }, [loadMovements]);

  const searchedMovements = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    if (!query) return movements;
    return movements.filter((movement) =>
      [movement.productName, movement.reason].some((value) => value.toLocaleLowerCase("es-MX").includes(query)),
    );
  }, [movements, search]);

  const filteredMovements = useMemo(() => {
    if (filter === "all") return searchedMovements;
    return searchedMovements.filter((movement) => movement.type === filter);
  }, [filter, searchedMovements]);

  if (loading) return <View style={styles.statusContainer}><ActivityIndicator size="large" /><Text style={styles.statusText}>Cargando historial...</Text></View>;
  if (error) return (
    <View style={styles.statusContainer}><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => { void loadMovements(); }} style={styles.retryButton}><Text style={styles.retryText}>Reintentar</Text></Pressable></View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={filteredMovements}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(movement) => movement.id}
        ListEmptyComponent={<Text style={styles.emptyText}>{movements.length === 0 ? "No hay movimientos registrados" : "No se encontraron resultados"}</Text>}
        ListHeaderComponent={
          <View><Text style={styles.title}>Historial de inventario</Text><TextInput accessibilityLabel="Buscar movimientos" onChangeText={setSearch} placeholder="Buscar por producto o motivo" placeholderTextColor="#6B7280" style={styles.searchInput} value={search} /><View style={styles.filters}><FilterButton active={filter === "all"} label="Todos" onPress={() => setFilter("all")} /><FilterButton active={filter === "entry"} label="Entradas" onPress={() => setFilter("entry")} /><FilterButton active={filter === "exit"} label="Salidas" onPress={() => setFilter("exit")} /><FilterButton active={filter === "adjustment"} label="Ajustes" onPress={() => setFilter("adjustment")} /></View></View>
        }
        renderItem={({ item }) => <MovementRow movement={item} />}
        style={styles.list}
      />
    </View>
  );
}

function FilterButton({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.filterButton, active && styles.filterActive]}><Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text></Pressable>;
}

function MovementRow({ movement }: { movement: InventoryMovement }) {
  const typeLabel = movement.type === "entry" ? "Entrada" : movement.type === "exit" ? "Salida" : "Ajuste";
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}><Text style={styles.productName}>{movement.productName}</Text><Text style={styles.typeLabel}>{typeLabel}</Text></View>
      <Text style={styles.detail}>Cantidad: {formatQuantity(movement.quantity)}</Text>
      <Text style={styles.detail}>Existencia anterior: {formatQuantity(movement.previousStock)}</Text>
      <Text style={styles.detail}>Existencia nueva: {formatQuantity(movement.newStock)}</Text>
      <Text style={styles.reason}>Motivo: {movement.reason}</Text>
      <View style={styles.footer}>
        <Text style={styles.date}>{new Date(movement.createdAt).toLocaleString("es-MX")}</Text>
        {movement.userName && <Text style={styles.user}>Por: {movement.userName}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF0F3", paddingHorizontal: 32 },
  list: { width: "100%", maxWidth: 1000, alignSelf: "center" },
  listContent: { paddingVertical: 32, paddingBottom: 48 },
  title: { color: "#1F2937", fontSize: 36, fontWeight: "700" },
  searchInput: { minHeight: 58, marginTop: 24, borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, backgroundColor: "#FFFFFF", color: "#1F2937", fontSize: 18, paddingHorizontal: 18 },
  filters: { marginTop: 16, marginBottom: 24, flexDirection: "row", flexWrap: "wrap", gap: 10 },
  filterButton: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: "#9CA3AF", borderRadius: 10, backgroundColor: "#FFFFFF", paddingHorizontal: 18 },
  filterActive: { borderColor: "#2563EB", backgroundColor: "#2563EB" },
  filterText: { color: "#374151", fontSize: 16, fontWeight: "600" },
  filterTextActive: { color: "#FFFFFF" },
  separator: { height: 14 },
  card: { borderRadius: 14, backgroundColor: "#FFFFFF", padding: 22 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 20 },
  productName: { flex: 1, color: "#1F2937", fontSize: 21, fontWeight: "700" },
  typeLabel: { color: "#2563EB", fontSize: 17, fontWeight: "700" },
  detail: { marginTop: 8, color: "#4B5563", fontSize: 16 },
  reason: { marginTop: 12, color: "#374151", fontSize: 17, fontWeight: "600" },
  footer: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { color: "#6B7280", fontSize: 15 },
  user: { color: "#6B7280", fontSize: 14, fontStyle: 'italic' },
  emptyText: { marginTop: 40, color: "#6B7280", fontSize: 18, textAlign: "center" },
  statusContainer: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0F3", padding: 32 },
  statusText: { marginTop: 14, color: "#4B5563", fontSize: 18 },
  errorText: { color: "#B91C1C", fontSize: 18, textAlign: "center" },
  retryButton: { minWidth: 180, minHeight: 52, marginTop: 20, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: "#2563EB" },
  retryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
});
