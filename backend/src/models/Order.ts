import { Schema, model, Document, Types } from 'mongoose';

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface IOrderItem {
  product: Types.ObjectId;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  totalPrice: number;
  format: 'PHYSICAL' | 'PDF';
}

export interface IOrder extends Document {
  customer: Types.ObjectId;
  items: IOrderItem[];
  totalAmount: number;
  status: OrderStatus;
  customerNote?: string;
  deliveryAddress?: string;
  paymentProofImage: string;
  rejectionReason?: string;
  confirmedSale?: Types.ObjectId;
  reviewedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    format: { type: String, enum: ['PHYSICAL', 'PDF'], default: 'PHYSICAL' },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    items: { type: [orderItemSchema], required: true, validate: (v: IOrderItem[]) => v.length > 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['PENDING', 'CONFIRMED', 'REJECTED'], default: 'PENDING' },
    customerNote: { type: String, trim: true },
    deliveryAddress: { type: String, trim: true },
    paymentProofImage: { type: String, required: true },
    rejectionReason: { type: String, trim: true },
    confirmedSale: { type: Schema.Types.ObjectId, ref: 'Sale' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Admin order inbox lists/filters by status and sorts newest-first; customer
// order history is always scoped to one customer and sorted newest-first —
// without these, Mongo falls back to a full collection scan + in-memory sort.
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customer: 1, createdAt: -1 });

orderSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Order = model<IOrder>('Order', orderSchema);
