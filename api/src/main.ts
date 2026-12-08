import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { corsConfigFromEnv, isAllowedOrigin } from './cors.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const cors = corsConfigFromEnv(process.env);
  app.enableCors({
    origin: (origin: string | undefined, done: (err: Error | null, allow?: boolean) => void) =>
      done(null, isAllowedOrigin(origin, cors)),
  });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3100);
}
await bootstrap();
