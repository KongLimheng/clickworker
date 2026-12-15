import type { AppInstance } from '../types/app-instance.js';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

export function registerZod(app: AppInstance): void {
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
}
