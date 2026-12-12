import crypto from 'node:crypto';
import { put } from '@vercel/blob';

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB decoded

// Camera captures (and any other client-side image sources) arrive as
// `data:<mime>;base64,<payload>` strings. Storing that string straight in a
// Mongo document was bloating every product to 15-150KB and slowing down
// every list/search query. Serverless functions also have no persistent
// local disk, so instead of writing to disk this uploads once to Vercel
// Blob storage and the DB only ever holds the short public URL it returns.
export async function saveDataUrlImage(dataUrl: string): Promise<string> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Расм формати нотўғри (faqat jpeg/png/webp)');
  }
  const [, mime, base64] = match;
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Расм ҳажми жуда катта (макс. 5MB)');
  }

  const filename = `${crypto.randomUUID()}.${EXT_BY_MIME[mime]}`;
  const blob = await put(filename, buffer, {
    access: 'public',
    contentType: mime,
  });
  return blob.url;
}

const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20MB decoded

// Same rationale as saveDataUrlImage: no persistent local disk on serverless,
// so ebook PDFs go straight to Vercel Blob and only the short public URL is
// stored on the product.
export async function savePdfFile(dataUrl: string): Promise<string> {
  const match = /^data:application\/pdf;base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Файл формати нотўғри (фақат PDF)');
  }
  const [, base64] = match;
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_PDF_BYTES) {
    throw new Error('Файл ҳажми жуда катта (макс. 20MB)');
  }

  const filename = `${crypto.randomUUID()}.pdf`;
  const blob = await put(filename, buffer, {
    access: 'public',
    contentType: 'application/pdf',
  });
  return blob.url;
}
