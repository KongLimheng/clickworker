import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { AppConfig } from '@repo/config';
import type { AppInstance } from '../types/app-instance.js';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';

export async function registerSwagger(app: AppInstance, config: AppConfig): Promise<void> {
  if (config.NODE_ENV === 'production') return;

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Clickworker ATS API',
        version: '0.1.0',
        description: 'REST API for the Clickworker ATS job board, resume marketplace, chat and admin tools.',
      },
      servers: [{ url: config.API_PUBLIC_URL }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
    transform: jsonSchemaTransform,
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true },
  });
}
