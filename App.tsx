import { NavigationContainer } from '@react-navigation/native';

import { ProductsProvider } from './src/context/ProductsContext';
import { SalesProvider } from './src/context/SalesContext';
import { AppNavigator } from './src/navigation/AppNavigator';

export default function App() {
  return (
    <ProductsProvider>
      <SalesProvider>
        <NavigationContainer>
          <AppNavigator />
        </NavigationContainer>
      </SalesProvider>
    </ProductsProvider>
  );
}
