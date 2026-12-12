export type AppRole = 'DIREKTOR' | 'KASSIR';

export interface JWTPayload {
  userId: string;
  role: AppRole;
  name: string;
}

export interface CustomerJWTPayload {
  type: 'customer';
  customerId: string;
  name: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JWTPayload;
    user: JWTPayload;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    customer?: CustomerJWTPayload;
  }
}
