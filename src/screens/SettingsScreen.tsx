import { StyleSheet, Text, View } from 'react-native';

export function SettingsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Configuración</Text>
      <Text style={styles.description}>El módulo de configuración está en construcción.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF0F3',
    padding: 32,
  },
  title: {
    color: '#1F2937',
    fontSize: 36,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    marginTop: 12,
    color: '#6B7280',
    fontSize: 20,
    textAlign: 'center',
  },
});
