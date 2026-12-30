export interface PublicCategory {
  id: string;
  name: string;
  icon?: string;
}

export type ProductFormat = 'PHYSICAL' | 'PDF';

export interface PublicProduct {
  id: string;
  name: string;
  category?: PublicCategory;
  brand?: string;
  author?: string;
  image?: string;
  description?: string;
  salePrice: number;
  inStock: boolean;
  unit: string;
  format: ProductFormat;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
}

export interface CartItem {
  product: PublicProduct;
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
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  customerNote?: string;
  deliveryAddress?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface ShopSettings {
  bankCardNumber: string;
  bankCardHolder?: string;
  paymentPhone: string;
}
