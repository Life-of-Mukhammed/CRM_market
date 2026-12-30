export type Role = 'DIREKTOR' | 'KASSIR';
export type PaymentType = 'NAQD' | 'KARTA' | 'ARALASH' | 'ONLINE';
export type SaleStatus = 'COMPLETED' | 'CANCELLED';
export type ExpenseCategory = 'ARENDA' | 'KOMMUNAL' | 'OYLIK' | 'TRANSPORT' | 'BOSHQA';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
  isActive: boolean;
  visibleInShop: boolean;
}

export type ProductFormat = 'PHYSICAL' | 'PDF';

export interface Product {
  id: string;
  name: string;
  category: Category | string;
  brand?: string;
  author?: string;
  barcode?: string;
  image?: string;
  description?: string;
  costPrice: number;
  salePrice: number;
  quantity: number;
  minAlert: number;
  unit: string;
  isActive: boolean;
  format: ProductFormat;
  pdfFile?: string;
  createdAt: string;
}

export interface SaleItem {
  product: string;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}

export interface Sale {
  id: string;
  saleNumber: string;
  kassir: { id: string; name: string } | string;
  totalAmount: number;
  discount: number;
  finalAmount: number;
  paymentType: PaymentType;
  status: SaleStatus;
  note?: string;
  items: SaleItem[];
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface OrderItem {
  product: string;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  totalPrice: number;
  format: ProductFormat;
}

export interface Order {
  id: string;
  customer: { id: string; name: string; phone: string; address?: string } | string;
  totalAmount: number;
  status: OrderStatus;
  customerNote?: string;
  deliveryAddress?: string;
  paymentProofImage: string;
  rejectionReason?: string;
  items: OrderItem[];
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  note?: string;
  date: string;
  createdBy: { id: string; name: string } | string;
  createdAt: string;
}

export interface Settings {
  bankCardNumber: string;
  bankCardHolder?: string;
  paymentPhone: string;
}

export interface DashboardStats {
  summary: {
    totalRevenue: number;
    totalCost: number;
    grossProfit: number;
    totalExpenses: number;
    netProfit: number;
    salesCount: number;
    stockValueCost: number;
    stockValueSale: number;
  };
  topProducts: {
    id: string;
    name: string;
    quantity: number;
    unit?: string;
    revenue: number;
    profit: number;
  }[];
  kassirStats: {
    name: string;
    count: number;
    revenue: number;
  }[];
  chartData: {
    date: string;
    revenue: number;
    profit: number;
    count: number;
  }[];
  lowStock: Product[];
}
