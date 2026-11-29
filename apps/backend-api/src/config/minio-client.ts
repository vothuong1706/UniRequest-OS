// SPDX-License-Identifier: Apache-2.0
import {
  CreateBucketCommand,
  DeleteBucketPolicyCommand,
  HeadBucketCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { config } from './environment.js';

const endpointProtocol = config.minio.useSSL ? 'https' : 'http';
const endpointUrl = `${endpointProtocol}://${config.minio.endpoint}:${config.minio.port}`;

export const s3Client = new S3Client({
  endpoint: endpointUrl,
  region: 'us-east-1',
  forcePathStyle: true,
  credentials: {
    accessKeyId: config.minio.accessKey,
    secretAccessKey: config.minio.secretKey,
  },
});

function isS3NotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    err.name === 'NotFound' ||
    err.name === 'NoSuchBucket' ||
    err.Code === 'NoSuchBucket' ||
    err.$metadata?.httpStatusCode === 404
  );
}

export const checkBucketExists = async (bucketName: string): Promise<boolean> => {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }));
    return true;
  } catch (error) {
    if (isS3NotFoundError(error)) {
      return false;
    }
    throw error;
  }
};

export const initMinioBucket = async (): Promise<void> => {
  const bucketName = config.minio.bucketName;
  try {
    const exists = await checkBucketExists(bucketName);
    if (!exists) {
      await s3Client.send(new CreateBucketCommand({ Bucket: bucketName }));
      console.log(`[MinIO] Đã tạo bucket Private thành công: ${bucketName}`);
    } else {
      console.log(`[MinIO] Bucket ${bucketName} đã sẵn sàng (chế độ Private).`);
    }

    // Đảm bảo bucket luôn ở chế độ Private (gỡ mọi policy Public Read cũ nếu từng tồn tại)
    try {
      await s3Client.send(new DeleteBucketPolicyCommand({ Bucket: bucketName }));
    } catch (policyError) {
      const err = policyError as {
        name?: string;
        Code?: string;
        $metadata?: { httpStatusCode?: number };
      };
      const isNoPolicy =
        err?.name === 'NoSuchBucketPolicy' ||
        err?.Code === 'NoSuchBucketPolicy' ||
        err?.$metadata?.httpStatusCode === 404;
      if (!isNoPolicy) {
        throw policyError;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[MinIO] Cảnh báo khởi tạo bucket ${bucketName}:`, message);
  }
};
