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
  useWindowDimensions,
  View,
} from 'react-native';

import { useAuth } from '../context/AuthContext';
import { useCashRegister } from '../context/CashRegisterContext';
import { useSettings } from '../context/SettingsContext';
import { getDashboardSummary, type DashboardSummary } from '../database/dashboardRepository';
import type { RootStackParamList } from '../types/navigation';
import type { UserRole } from '../types/user';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

function formatDate(): string {
  const now = new Date();
  return now.toLocaleDateString('es-MX', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function DashboardScreen({ navigation }: Props) {
  const { currentUser, logout, can } = useAuth();
  const { currentSession } = useCashRegister();
  const { settings } = useSettings();
  const { width } = useWindowDimensions();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const businessName = settings.businessName || 'Ferretería POS';
  const lowStockLimit = settings.lowStockLimit ?? 5;
  const isWideTablet = width >= 900;

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDashboardSummary(lowStockLimit);
      setSummary(data);
    } catch (operationError) {
      const message = operationError instanceof Error
        ? operationError.message
        : 'No fue posible cargar las estadísticas.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [lowStockLimit]);

  useFocusEffect(
    useCallback(() => {
      void loadSummary();
    }, [loadSummary]),
  );

  const handleLogout = () => {
    if (currentSession && currentSession.status === 'open') {
      Alert.alert(
        'Acción no permitida',
        'Existe una caja abierta. Debes cerrarla antes de cerrar sesión.',
        [{ text: 'Entendido', style: 'cancel' }]
      );
      return;
    }
    
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que deseas salir?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => void logout() },
      ]
    );
  };

  const roleLabels: Record<UserRole, string> = {
    admin: 'Administrador',
    cashier: 'Cajero',
    inventory: 'Inventario'
  };

  if (loading) {
    return (
      <View style={styles.statusContainer}>
        <ActivityIndicator size="large" />
        <Text style={styles.statusMessage}>Cargando estadísticas...</Text>
      </View>
    );
  }

  if (error || !summary) {
    return (
      <View style={styles.statusContainer}>
        <Text style={styles.errorMessage}>{error ?? 'No se pudieron cargar las estadísticas.'}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => { void loadSummary(); }}
          style={({ pressed }) => [styles.retryButton, pressed && styles.buttonPressed]}>
          <Text style={styles.retryButtonText}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  const statisticCards: { label: string; value: string; accent?: string }[] = [
    { label: 'Ventas de hoy', value: String(summary.todaySalesCount), accent: '#2563EB' },
    { label: 'Ingresos de hoy', value: formatCurrency(summary.todayRevenue), accent: '#059669' },
    { label: 'Productos registrados', value: String(summary.totalProducts) },
    { label: 'Unidades en inventario', value: String(summary.totalUnits) },
    { label: 'Stock bajo', value: String(summary.lowStockProducts), accent: '#B45309' },
    { label: 'Agotados', value: String(summary.outOfStockProducts), accent: '#B91C1C' },
    { label: 'Ventas del mes', value: String(summary.monthSalesCount), accent: '#2563EB' },
    { label: 'Ingresos del mes', value: formatCurrency(summary.monthRevenue), accent: '#059669' },
  ];

  const moduleCards: { title: string; description: string; route: keyof RootStackParamList }[] = [
    { title: 'Caja', description: 'Abre, controla y cierra el turno de caja', route: 'CashRegister' },
    { title: 'Ventas', description: 'Crea una nueva venta', route: 'Sales' },
    { title: 'Compras', description: 'Registra entradas de mercancía', route: 'Purchases' },
    { title: 'Productos', description: 'Administra el catálogo de productos', route: 'Products' },
    { title: 'Inventario', description: 'Consulta y ajusta existencias', route: 'Inventory' },
    { title: 'Clientes', description: 'Administra los datos de tus clientes', route: 'Customers' },
    { title: 'Créditos', description: 'Consulta saldos pendientes y abonos de clientes', route: 'CreditAccounts' },
    { title: 'Historial de ventas', description: 'Consulta ventas y sus detalles', route: 'Reports' },
    { title: 'Configuración', description: 'Datos generales de la tienda', route: 'Settings' },
  ];

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      style={styles.container}
      showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* ── Encabezado ── */}
        <View style={styles.headerContainer}>
          <View>
            <Text style={styles.title}>{businessName}</Text>
            <Text style={styles.subtitle}>Sistema de punto de venta</Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>
          {currentUser && (
            <View style={styles.userContainer}>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{currentUser.name}</Text>
                <Text style={styles.userRole}>{roleLabels[currentUser.role]}</Text>
              </View>
              <Pressable style={styles.logoutButton} onPress={handleLogout}>
                <Text style={styles.logoutText}>Cerrar sesión</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* ── Estadísticas ── */}
        <Text style={styles.sectionTitle}>Resumen del día</Text>
        <View style={styles.statisticsGrid}>
          {statisticCards.map((card) => (
            <View
              key={card.label}
              style={[
                styles.statisticCard,
                isWideTablet ? styles.statisticCardWide : styles.statisticCardNarrow,
              ]}>
              <Text style={[styles.statisticValue, card.accent ? { color: card.accent } : undefined]}>
                {card.value}
              </Text>
              <Text style={styles.statisticLabel}>{card.label}</Text>
            </View>
          ))}
        </View>

        {/* ── Módulos ── */}
        <Text style={[styles.sectionTitle, styles.modulesTitle]}>Accesos rápidos</Text>
        <View style={styles.modulesGrid}>
          {moduleCards.filter(card => {
            // Apply permission checks here dynamically to hide modules if they don't have access
            if (card.route === 'Settings' && !can('manage_settings')) return false;
            if (card.route === 'CashRegister' && !can('manage_cash_register')) return false;
            if (card.route === 'Sales' && !can('register_sales')) return false;
            if (card.route === 'Purchases' && !can('register_purchases') && !can('view_purchase_history')) return false;
            if (card.route === 'Products' && !can('manage_products') && currentUser?.role !== 'cashier') return false;
            if (card.route === 'Inventory' && !can('adjust_inventory')) return false;
            if (card.route === 'Reports' && !can('view_sale_history')) return false;
            if (card.route === 'Customers' && !can('view_customers')) return false;
            if (card.route === 'CreditAccounts' && !can('view_credit_accounts')) return false;
            return true;
          }).map((card) => (
            <Pressable
              key={card.route}
              accessibilityRole="button"
              onPress={() => navigation.navigate(card.route as never)}
              style={({ pressed }) => [
                styles.moduleCard,
                isWideTablet ? styles.moduleCardWide : styles.moduleCardNarrow,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.moduleTitle}>{card.title}</Text>
              <Text style={styles.moduleDescription}>{card.description}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF0F3',
  },
  scrollContent: {
    paddingHorizontal: 32,
    paddingVertical: 36,
    paddingBottom: 60,
  },
  content: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
  },

  /* ── Header ── */
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 16,
  },
  userContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  userInfo: {
    alignItems: 'flex-end',
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
  },
  userRole: {
    fontSize: 14,
    color: '#6B7280',
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
  },
  logoutText: {
    color: '#B91C1C',
    fontWeight: '600',
    fontSize: 14,
  },
  title: {
    color: '#1F2937',
    fontSize: 36,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 4,
    color: '#6B7280',
    fontSize: 20,
  },
  date: {
    marginTop: 6,
    color: '#9CA3AF',
    fontSize: 16,
    textTransform: 'capitalize',
  },

  /* ── Sections ── */
  sectionTitle: {
    marginTop: 32,
    marginBottom: 16,
    color: '#1F2937',
    fontSize: 24,
    fontWeight: '700',
  },
  modulesTitle: {
    marginTop: 40,
  },

  /* ── Statistics grid ── */
  statisticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 16,
  },
  statisticCard: {
    minHeight: 110,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 20,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  statisticCardWide: {
    width: '23.5%',
  },
  statisticCardNarrow: {
    width: '48%',
  },
  statisticValue: {
    color: '#1F2937',
    fontSize: 30,
    fontWeight: '700',
  },
  statisticLabel: {
    marginTop: 6,
    color: '#6B7280',
    fontSize: 15,
  },

  /* ── Modules grid ── */
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 16,
  },
  moduleCard: {
    minHeight: 120,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 24,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  moduleCardWide: {
    width: '31.5%',
  },
  moduleCardNarrow: {
    width: '48%',
  },
  moduleTitle: {
    color: '#1F2937',
    fontSize: 22,
    fontWeight: '700',
  },
  moduleDescription: {
    marginTop: 8,
    color: '#6B7280',
    fontSize: 16,
  },

  /* ── Shared ── */
  buttonPressed: {
    opacity: 0.75,
  },

  /* ── Status ── */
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
});
