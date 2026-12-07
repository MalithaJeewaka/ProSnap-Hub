import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

export function configureApp(app: Awaited<ReturnType<typeof NestFactory.create>>): void {
  const configService = app.get(ConfigService);

  // HTTP Security Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Parse HttpOnly cookies for Web Dual-Mode Auth
  app.use(cookieParser());

  // Legacy path compatibility rewrite so unversioned clients seamlessly route to /api/v1/*
  // while Mobile, Desktop, and v1 Web clients use /api/v1/* directly.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (
      req.url !== '/' &&
      !req.url.startsWith('/?') &&
      !req.url.startsWith('/api/v1') &&
      req.url !== '/health'
    ) {
      req.url = `/api/v1${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
    }
    next();
  });

  app.setGlobalPrefix('api/v1', {
    exclude: ['/', 'health'],
  });

  // Strict Global DTO Validation & Mass-Assignment Protection
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // Environment-driven CORS supporting Web (cookies) + Mobile/Desktop (no Origin header)
  const rawOrigins = configService.get<string>('CORS_ORIGINS', 'http://localhost:3000');
  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Client-Platform',
      'X-Requested-With',
      'Accept',
    ],
  });

  // Hop-bounded Trust Proxy to prevent X-Forwarded-For spoofing
  const trustProxyHops = configService.get<number>('TRUST_PROXY_HOPS', 1);
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', trustProxyHops);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 5000);
  await app.listen(port);
}

if (require.main === module) {
  void bootstrap();
}
