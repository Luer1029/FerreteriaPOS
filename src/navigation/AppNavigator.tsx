import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AddCategoryScreen } from '../screens/AddCategoryScreen';
import { AddProductScreen } from '../screens/AddProductScreen';
import { AddSupplierScreen } from '../screens/AddSupplierScreen';
import { AdjustStockScreen } from '../screens/AdjustStockScreen';
import { AdvancedReportsScreen } from '../screens/AdvancedReportsScreen';
import { AddCashMovementScreen } from '../screens/AddCashMovementScreen';
import { BackupScreen } from '../screens/BackupScreen';
import { CashHistoryScreen } from '../screens/CashHistoryScreen';
import { CashMovementsScreen } from '../screens/CashMovementsScreen';
import { CashRegisterScreen } from '../screens/CashRegisterScreen';
import { CashSessionDetailScreen } from '../screens/CashSessionDetailScreen';
import { CloseCashRegisterScreen } from '../screens/CloseCashRegisterScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { CheckoutScreen } from '../screens/CheckoutScreen';
import { EditCategoryScreen } from '../screens/EditCategoryScreen';
import { EditProductScreen } from '../screens/EditProductScreen';
import { EditSupplierScreen } from '../screens/EditSupplierScreen';
import { InventoryHistoryScreen } from '../screens/InventoryHistoryScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { UsersScreen } from '../screens/UsersScreen';
import { AddUserScreen } from '../screens/AddUserScreen';
import { EditUserScreen } from '../screens/EditUserScreen';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { ProductsScreen } from '../screens/ProductsScreen';
import { PurchaseCheckoutScreen } from '../screens/PurchaseCheckoutScreen';
import { PurchaseDetailScreen } from '../screens/PurchaseDetailScreen';
import { PurchaseHistoryScreen } from '../screens/PurchaseHistoryScreen';
import { PurchasesScreen } from '../screens/PurchasesScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { SaleDetailScreen } from '../screens/SaleDetailScreen';
import { SalesScreen } from '../screens/SalesScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SupplierDetailScreen } from '../screens/SupplierDetailScreen';
import { SuppliersScreen } from '../screens/SuppliersScreen';
import { SaleReturnDetailScreen } from '../screens/SaleReturnDetailScreen';
import { SaleReturnsScreen } from '../screens/SaleReturnsScreen';
import { CreateSaleReturnScreen } from '../screens/CreateSaleReturnScreen';
import { TicketPreviewScreen } from '../screens/TicketPreviewScreen';
import { CustomersScreen } from '../screens/CustomersScreen';
import { AddCustomerScreen } from '../screens/AddCustomerScreen';
import { EditCustomerScreen } from '../screens/EditCustomerScreen';
import { CustomerDetailScreen } from '../screens/CustomerDetailScreen';
import { CustomerSalesScreen } from '../screens/CustomerSalesScreen';
import { CustomerCreditScreen } from '../screens/CustomerCreditScreen';
import { CustomerPaymentsScreen } from '../screens/CustomerPaymentsScreen';
import { AddCustomerPaymentScreen } from '../screens/AddCustomerPaymentScreen';
import { CreditAccountsScreen } from '../screens/CreditAccountsScreen';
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
      <Stack.Screen name="SaleDetail" component={SaleDetailScreen} options={{ title: 'Detalle de Venta' }} />
      <Stack.Screen name="TicketPreview" component={TicketPreviewScreen} options={{ title: 'Vista Previa del Ticket' }} />
      <Stack.Screen name="CreateSaleReturn" component={CreateSaleReturnScreen} options={{ title: 'Registrar Devolución' }} />
      <Stack.Screen name="SaleReturns" component={SaleReturnsScreen} options={{ title: 'Devoluciones' }} />
      <Stack.Screen name="SaleReturnDetail" component={SaleReturnDetailScreen} options={{ title: 'Detalle de Devolución' }} />
      <Stack.Screen name="Customers" component={CustomersScreen} options={{ title: 'Clientes' }} />
      <Stack.Screen name="AddCustomer" component={AddCustomerScreen} options={{ title: 'Agregar Cliente' }} />
      <Stack.Screen name="EditCustomer" component={EditCustomerScreen} options={{ title: 'Editar Cliente' }} />
      <Stack.Screen name="CustomerDetail" component={CustomerDetailScreen} options={{ title: 'Detalle de Cliente' }} />
      <Stack.Screen name="CustomerSales" component={CustomerSalesScreen} options={{ title: 'Compras del Cliente' }} />
      <Stack.Screen name="CustomerCredit" component={CustomerCreditScreen} options={{ title: 'Cuenta de Crédito' }} />
      <Stack.Screen name="CustomerPayments" component={CustomerPaymentsScreen} options={{ title: 'Historial de Abonos' }} />
      <Stack.Screen name="AddCustomerPayment" component={AddCustomerPaymentScreen} options={{ title: 'Registrar Abono' }} />
      <Stack.Screen name="CreditAccounts" component={CreditAccountsScreen} options={{ title: 'Cuentas por Cobrar' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Configuración" }} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: "Categorías" }} />
      <Stack.Screen name="AddCategory" component={AddCategoryScreen} options={{ title: "Agregar categoría" }} />
      <Stack.Screen name="EditCategory" component={EditCategoryScreen} options={{ title: "Editar categoría" }} />
      <Stack.Screen name="Suppliers" component={SuppliersScreen} options={{ title: "Proveedores" }} />
      <Stack.Screen name="AddSupplier" component={AddSupplierScreen} options={{ title: "Agregar proveedor" }} />
      <Stack.Screen name="EditSupplier" component={EditSupplierScreen} options={{ title: "Editar proveedor" }} />
      <Stack.Screen name="SupplierDetail" component={SupplierDetailScreen} options={{ title: "Detalle del proveedor" }} />
      <Stack.Screen name="Purchases" component={PurchasesScreen} options={{ title: "Compras" }} />
      <Stack.Screen name="PurchaseCheckout" component={PurchaseCheckoutScreen} options={{ title: "Confirmar compra" }} />
      <Stack.Screen name="PurchaseHistory" component={PurchaseHistoryScreen} options={{ title: "Historial de compras" }} />
      <Stack.Screen name="PurchaseDetail" component={PurchaseDetailScreen} options={{ title: "Detalle de compra" }} />
      <Stack.Screen name="AdvancedReports" component={AdvancedReportsScreen} options={{ title: "Reportes avanzados" }} />
      <Stack.Screen name="Backup" component={BackupScreen} options={{ title: "Respaldo y Restauración" }} />
      <Stack.Screen name="CashRegister" component={CashRegisterScreen} options={{ title: "Caja" }} />
      <Stack.Screen name="AddCashMovement" component={AddCashMovementScreen} options={{ title: "Registrar Movimiento" }} />
      <Stack.Screen name="CashMovements" component={CashMovementsScreen} options={{ title: "Movimientos del turno" }} />
      <Stack.Screen name="CloseCashRegister" component={CloseCashRegisterScreen} options={{ title: "Cerrar caja" }} />
      <Stack.Screen name="CashHistory" component={CashHistoryScreen} options={{ title: "Historial de cortes" }} />
      <Stack.Screen name="CashSessionDetail" component={CashSessionDetailScreen} options={{ title: "Detalle de corte" }} />
      <Stack.Screen name="Users" component={UsersScreen} options={{ title: "Usuarios" }} />
      <Stack.Screen name="AddUser" component={AddUserScreen} options={{ title: "Agregar Usuario" }} />
      <Stack.Screen name="EditUser" component={EditUserScreen} options={{ title: "Editar Usuario" }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: "Cambiar Contraseña" }} />
    </Stack.Navigator>
  );
}
