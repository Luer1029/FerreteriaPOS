import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AddProductScreen } from '../screens/AddProductScreen';
import { AdjustStockScreen } from '../screens/AdjustStockScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { CheckoutScreen } from '../screens/CheckoutScreen';
import { EditProductScreen } from '../screens/EditProductScreen';
import { InventoryHistoryScreen } from '../screens/InventoryHistoryScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
import { SaleDetailScreen } from '../screens/SaleDetailScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { SalesScreen } from '../screens/SalesScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator() {
  return (
    <Stack.Navigator initialRouteName="Dashboard">
      <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Products" component={ProductsScreen} options={{ title: "Productos" }} />
      <Stack.Screen name="AddProduct" component={AddProductScreen} options={{ title: "Agregar producto" }} />
      <Stack.Screen name="EditProduct" component={EditProductScreen} options={{ title: "Editar producto" }} />
      <Stack.Screen name="Sales" component={SalesScreen} options={{ title: "Nueva venta" }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: "Cobrar venta" }} />
      <Stack.Screen name="Inventory" component={InventoryScreen} options={{ title: "Inventario" }} />
      <Stack.Screen name="AdjustStock" component={AdjustStockScreen} options={{ title: "Ajustar existencia" }} />
      <Stack.Screen name="InventoryHistory" component={InventoryHistoryScreen} options={{ title: "Historial de inventario" }} />
      <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: "Reportes" }} />
      <Stack.Screen name="SaleDetail" component={SaleDetailScreen} options={{ title: "Detalle de venta" }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Configuración" }} />
    </Stack.Navigator>
  );
}
