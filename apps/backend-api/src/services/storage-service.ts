// SPDX-License-Identifier: Apache-2.0
import crypto from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { s3Client } from '../config/minio-client.js';
import { config } from '../config/environment.js';

export class StorageService {
  /**
   * Tải file lên bucket Private của MinIO (S3-compatible) và trả về đường dẫn proxy nội bộ
   */
  async uploadFile(file: Express.Multer.File): Promise<{
    url: string;
    objectName: string;
    originalName: string;
    size: number;
    mimeType: string;
  }> {
    const bucketName = config.minio.bucketName;
    const fileExt = path.extname(file.originalname);
    const sanitizedBase = path
      .basename(file.originalname, fileExt)
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    const randomHash = crypto.randomBytes(6).toString('hex');
    const objectName = `${Date.now()}_${randomHash}_${sanitizedBase}${fileExt}`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: objectName,
        Body: file.buffer,
        ContentLength: file.size,
        ContentType: file.mimetype,
        Metadata: {
          'original-name': encodeURIComponent(file.originalname),
        },
      })
    );

    const baseUrl = config.minio.publicUrl.replace(/\/+$/, '');
    const publicUrl =
      baseUrl === 'proxy' || baseUrl.startsWith('/')
        ? `/api/upload/files/${objectName}`
        : `${baseUrl}/${bucketName}/${objectName}`;

    return {
      url: publicUrl,
      objectName,
      originalName: file.originalname,
      size: file.size,
      mimeType: file.mimetype,
    };
  }

  /**
   * Đọc luồng tệp từ MinIO để phục vụ qua API Proxy (/api/upload/files/:objectName)
   * giúp hoạt động xuyên suốt qua HTTPS / Tunnel / Same-Origin Proxy.
   */
  async getObjectStream(objectName: string): Promise<{
    stream: NodeJS.ReadableStream;
    contentType: string;
    size: number;
  }> {
    const safeName = path.basename(objectName).trim();
    if (!safeName || safeName !== objectName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
      const invalidError = new Error('Tên tệp không hợp lệ.') as Error & {
        statusCode?: number;
      };
      invalidError.statusCode = 400;
      throw invalidError;
    }

    const bucketName = config.minio.bucketName;
    try {
      const response = await s3Client.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: safeName,
        })
      );

      let stream: NodeJS.ReadableStream;
      if (response.Body instanceof Readable) {
        stream = response.Body;
      } else if (
        response.Body &&
        typeof (response.Body as { transformToByteArray?: () => Promise<Uint8Array> })
          .transformToByteArray === 'function'
      ) {
        const bytes = await (
          response.Body as { transformToByteArray: () => Promise<Uint8Array> }
        ).transformToByteArray();
        stream = Readable.from(Buffer.from(bytes));
      } else {
        const notFound = new Error('Không tìm thấy tệp đính kèm.') as Error & {
          code?: string;
        };
        notFound.code = 'NoSuchKey';
        throw notFound;
      }

      const contentType = response.ContentType || 'application/octet-stream';
      const size =
        typeof response.ContentLength === 'number' ? response.ContentLength : 0;

      return {
        stream,
        contentType,
        size,
      };
    } catch (error) {
      const s3Err = error as Error & {
        name?: string;
        Code?: string;
        code?: string;
        $metadata?: { httpStatusCode?: number };
      };
      if (
        s3Err?.name === 'NoSuchKey' ||
        s3Err?.name === 'NotFound' ||
        s3Err?.Code === 'NoSuchKey' ||
        s3Err?.$metadata?.httpStatusCode === 404
      ) {
        const notFound = new Error('Không tìm thấy tệp đính kèm.') as Error & {
          code?: string;
        };
        notFound.code = 'NoSuchKey';
        throw notFound;
      }
      throw error;
    }
  }
}

export const storageService = new StorageService();
