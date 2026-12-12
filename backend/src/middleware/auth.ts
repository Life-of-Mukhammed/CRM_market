import { FastifyRequest, FastifyReply } from 'fastify';
import '../types/index';
import { CustomerJWTPayload } from '../types/index';

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
    // A customer token is validly signed with the same secret, so jwtVerify()
    // alone would also accept it here — this shape check keeps shop logins
    // from reaching staff-only routes.
    if (request.user.role !== 'DIREKTOR' && request.user.role !== 'KASSIR') {
      throw new Error('invalid token type');
    }
  } catch {
    reply.status(401).send({ error: 'Авторизация талаб қилинади' });
  }
}

export async function authenticateCustomer(request: FastifyRequest, reply: FastifyReply) {
  try {
    const decoded = await request.jwtVerify<CustomerJWTPayload>();
    if (decoded.type !== 'customer') {
      throw new Error('invalid token type');
    }
    request.customer = decoded;
  } catch {
    reply.status(401).send({ error: 'Авторизация талаб қилинади' });
  }
}

export function requireRole(...roles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    if (reply.sent) return;
    if (!roles.includes(request.user.role)) {
      reply.status(403).send({ error: "Рухсат йўқ" });
    }
  };
}
