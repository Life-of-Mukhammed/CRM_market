import { Schema, model, Document } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  icon?: string;
  isActive: boolean;
  visibleInShop: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    icon: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    visibleInShop: { type: Boolean, default: false },
  },
  { timestamps: true }
);

categorySchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Category = model<ICategory>('Category', categorySchema);
