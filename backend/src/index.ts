import 'dotenv/config';
import { buildApp } from './app';

async function start() {
  const app = await buildApp();
  const PORT = parseInt(process.env.PORT || '3001');
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`MARKET Backend running on port ${PORT}`);
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
