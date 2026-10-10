import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApp } from '../src/app';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await buildApp();
  app.server.emit('request', req, res);
}
