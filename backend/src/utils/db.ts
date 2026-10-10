import mongoose from 'mongoose';

export async function connectDB() {
  // On Vercel the module stays warm between invocations on the same
  // instance, so without this guard every request would open a new
  // connection instead of reusing the existing one.
  if (mongoose.connection.readyState === 1) return;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI aniqlanmagan. .env faylini tekshiring.');
  }

  mongoose.connection.on('connected', () => console.log('MongoDB ulanish muvaffaqiyatli'));
  mongoose.connection.on('error', (err) => console.error('MongoDB xatolik:', err));

  await mongoose.connect(uri);
}
