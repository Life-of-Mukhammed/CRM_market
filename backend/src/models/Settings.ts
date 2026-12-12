import { Schema, model, Document } from 'mongoose';

export interface ISettings extends Document {
  bankCardNumber: string;
  bankCardHolder?: string;
  paymentPhone: string;
}

const settingsSchema = new Schema<ISettings>({
  bankCardNumber: { type: String, default: '', trim: true },
  bankCardHolder: { type: String, trim: true },
  paymentPhone: { type: String, default: '', trim: true },
});

settingsSchema.set('toJSON', {
  transform: (_doc, ret: any) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Settings = model<ISettings>('Settings', settingsSchema);

// Single shared document — the store only has one set of payment
// requisites, so there's no query param or id to look it up by.
export async function getOrCreateSettings(): Promise<ISettings> {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({});
  }
  return settings;
}
