export interface Customer {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  notes: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerInput {
  name: string;
  businessName: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  notes: string;
}

export interface UpdateCustomerInput extends CreateCustomerInput {
  id: string;
  isActive: boolean;
}
