import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as express from 'express'
import { join } from 'path'
import cookieParser = require('cookie-parser')
import helmet from 'helmet'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule,{rawBody:true})
  const config = app.get(ConfigService)

  // Profile images only. Student documents must never use a public static mount.
  app.use('/uploads/avatars', express.static(join(process.cwd(), 'uploads', 'avatars'), {
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }))

  // Security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          scriptSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  )

  // Cookie parser — needed for HttpOnly refresh token
  app.use(cookieParser())

  // CORS — allow frontend origins
  const frontendUrl = config.get<string>('FRONTEND_URL') || 'http://localhost:3001'
  app.enableCors({
    origin: [
      frontendUrl,
      ...(config.get('NODE_ENV') === 'production' ? [] : ['http://localhost:3000','http://localhost:3001','http://127.0.0.1:3000','http://127.0.0.1:3001']),
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })

  // Global validation — strip unknown fields, whitelist only DTO props
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  )

  // API prefix
  app.setGlobalPrefix('api/v1')

  const port = config.get<number>('PORT') ?? 4000
  await app.listen(port)
  console.log(`🚀 Backend running on http://localhost:${port}/api/v1`)
}

bootstrap()
