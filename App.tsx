import { NavigationContainer } from '@react-navigation/native';

import { CashRegisterProvider } from './src/context/CashRegisterContext';
import { CategoriesProvider } from './src/context/CategoriesContext';
import { DatabaseProvider } from './src/context/DatabaseContext';
import { ProductsProvider } from './src/context/ProductsContext';
import { PurchasesProvider } from './src/context/PurchasesContext';
import { SalesProvider } from './src/context/SalesContext';
import { SettingsProvider } from './src/context/SettingsContext';
import { SuppliersProvider } from './src/context/SuppliersContext';
import { CustomersProvider } from './src/context/CustomersContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AuthNavigator } from './src/navigation/AuthNavigator';
import { ActivityIndicator, View } from 'react-native';

function RootNavigator() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#EEF0F3' }}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? <AppNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <DatabaseProvider>
      <SettingsProvider>
        <SuppliersProvider>
          <CustomersProvider>
            <CategoriesProvider>
              <ProductsProvider>
                <AuthProvider>
                  <CashRegisterProvider>
                    <SalesProvider>
                    <PurchasesProvider>
                      <RootNavigator />
                    </PurchasesProvider>
                  </SalesProvider>
                </CashRegisterProvider>
                </AuthProvider>
              </ProductsProvider>
            </CategoriesProvider>
          </CustomersProvider>
        </SuppliersProvider>
      </SettingsProvider>
    </DatabaseProvider>
  );
}
