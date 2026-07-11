import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
      showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        <Text style={styles.title}>Ferretería POS</Text>
        <Text style={styles.subtitle}>Sistema de punto de venta</Text>

        <View style={styles.grid}>
          <ModuleButton label="Productos" onPress={() => navigation.navigate("Products")} />
          <ModuleButton label="Nueva venta" onPress={() => navigation.navigate("Sales")} />
          <ModuleButton label="Inventario" onPress={() => navigation.navigate("Inventory")} />
          <ModuleButton label="Reportes" onPress={() => navigation.navigate("Reports")} />
          <ModuleButton label="Configuración" onPress={() => navigation.navigate("Settings")} />
        </View>
      </View>
    </ScrollView>
  );
}

type ModuleButtonProps = {
  label: string;
  onPress: () => void;
};

function ModuleButton({ label, onPress }: ModuleButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 32,
  },
  content: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  title: {
    color: '#1F2937',
    fontSize: 36,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    color: '#6B7280',
    fontSize: 20,
    textAlign: 'center',
  },
  grid: {
    marginTop: 36,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 20,
  },
  button: {
    width: '48%',
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 24,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    color: '#1F2937',
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
});
