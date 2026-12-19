import { INestApplication, ValidationPipe } from '@nestjs/common';

/**
 * Configuración común de la aplicación. La usan main.ts y los tests e2e,
 * así las pruebas validan exactamente el mismo comportamiento que producción.
 */
export function configureApp(app: INestApplication): void {
  // CORS: desactivado por defecto. Solo se activa si CORS_ORIGIN define los
  // orígenes permitidos (lista separada por comas), p. ej. para un frontend
  // que envíe eventos desde el navegador.
  const origins = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (origins.length > 0) {
    app.enableCors({ origin: origins });
  }

  // Aplica las validaciones de los DTO antes de procesar las peticiones.
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
}
