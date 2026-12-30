import { Schema, model, Document, Types } from 'mongoose';

export type PaymentType = 'NAQD' | 'KARTA' | 'ARALASH' | 'ONLINE';
export type SaleStatus = 'COMPLETED' | 'CANCELLED';

export interface ISaleItem {
  product: Types.ObjectId;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}

export interface ISale extends Document {
  saleNumber: string;
  kassir: Types.ObjectId;
  items: ISaleItem[];
  totalAmount: number;
  discount: number;
  finalAmount: number;
  paymentType: PaymentType;
  status: SaleStatus;
  note?: string;
  sourceOrder?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const saleItemSchema = new Schema<ISaleItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new Schema<ISale>(
  {
    saleNumber: { type: String, required: true, unique: true },
    kassir: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [saleItemSchema], required: true, validate: (v: ISaleItem[]) => v.length > 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    finalAmount: { type: Number, required: true, min: 0 },
    paymentType: { type: String, enum: ['NAQD', 'KARTA', 'ARALASH', 'ONLINE'], required: true },
    status: { type: String, enum: ['COMPLETED', 'CANCELLED'], default: 'COMPLETED' },
    note: { type: String, trim: true },
    sourceOrder: { type: Schema.Types.ObjectId, ref: 'Order' },
  },
  { timestamps: true }
);

// Sales list, "today's sales", and the dashboard report all filter/sort by
// createdAt (optionally scoped to a kassir or COMPLETED status) — without
// these, Mongo falls back to a full collection scan + in-memory sort on
// every request, which gets slower as sales history grows.
saleSchema.index({ createdAt: -1 });
saleSchema.index({ kassir: 1, createdAt: -1 });
saleSchema.index({ status: 1, createdAt: -1 });

saleSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Sale = model<ISale>('Sale', saleSchema);
