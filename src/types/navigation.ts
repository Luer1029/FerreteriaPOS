export type RootStackParamList = {
  Dashboard: undefined;
  Products: undefined;
  AddProduct: undefined;
  EditProduct: { productId: string };
  Sales: undefined;
  Checkout: { items: { productId: string; quantity: number }[] };
  Inventory: undefined;
  AdjustStock: { productId: string };
  InventoryHistory: undefined;
  Reports: undefined;
  SaleDetail: { saleId: string };
  Settings: undefined;
};
