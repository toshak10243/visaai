import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
@Catch()
export class DocumentFailureFilter implements ExceptionFilter {
  private readonly logger = new Logger('DocumentOperation');
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    response.setHeader('Cache-Control', 'private, no-store');
    if (error instanceof HttpException) {
      const status = error.getStatus(),
        body = error.getResponse();
      response
        .status(status)
        .json(
          typeof body === 'string'
            ? { statusCode: status, message: body }
            : body,
        );
      return;
    }
    this.logger.error(
      'Document operation failed; sensitive diagnostic details withheld',
    );
    response.status(503).json({
      statusCode: 503,
      message:
        'The document service is temporarily unavailable. Retry when connected.',
    });
  }
}
