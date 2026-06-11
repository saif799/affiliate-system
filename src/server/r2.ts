// src/server/r2.ts
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

// Retrieve credentials from environment variables
const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME;
const publicUrl = process.env.CLOUDFLARE_R2_PUBLIC_URL;

// Helper to check if credentials are configured
export function isR2Configured(): boolean {
  return !!(accountId && accessKeyId && secretAccessKey && bucketName);
}

if (!isR2Configured()) {
  console.warn(
    '⚠️ Cloudflare R2 credentials are not fully configured in your environment variables. ' +
    'Please check CLOUDFLARE_R2_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID, CLOUDFLARE_R2_SECRET_ACCESS_KEY, and CLOUDFLARE_R2_BUCKET_NAME.'
  );
}

// Initialize the S3Client configured for Cloudflare R2
const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId || 'dummy'}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: accessKeyId || 'dummy',
    secretAccessKey: secretAccessKey || 'dummy',
  },
});

/**
 * Sanitizes a filename to prevent malicious inputs, directory traversal,
 * and command injection.
 */
export function sanitizeFilename(filename: string): string {
  const dotIndex = filename.lastIndexOf('.');
  const base = dotIndex === -1 ? filename : filename.slice(0, dotIndex);
  const ext = dotIndex === -1 ? '' : filename.slice(dotIndex);

  // Keep alphanumeric, hyphens, and underscores. Convert spaces to underscores.
  const cleanBase = base
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9\-_]/g, '')
    .slice(0, 100); // Prevent overflow

  // Validate extension format
  const cleanExt = ext.replace(/[^a-zA-Z0-9.]/g, '').toLowerCase();

  return `${cleanBase || 'image'}${cleanExt}`;
}

interface SignUploadParams {
  filename: string;
  contentType: string;
  fileSize: number;
  folder?: string;
  allowedTypes?: string[];
  maxSizeMB?: number;
}

/**
 * Generates a presigned URL for direct client upload to Cloudflare R2.
 */
export async function getPresignedUploadUrl({
  filename,
  contentType,
  fileSize,
  folder = 'uploads',
  allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  maxSizeMB = 5,
}: SignUploadParams): Promise<{ uploadUrl: string; fileUrl: string; key: string }> {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is not configured on the server.');
  }

  // Enforce server-side security checks
  if (!allowedTypes.includes(contentType)) {
    throw new Error(`Invalid file type: ${contentType}. Allowed types are: ${allowedTypes.join(', ')}`);
  }

  const maxBytes = maxSizeMB * 1024 * 1024;
  if (fileSize > maxBytes) {
    throw new Error(`File exceeds maximum allowed size of ${maxSizeMB}MB.`);
  }

  // Sanitize name and build a unique R2 Key
  const cleanName = sanitizeFilename(filename);
  const uniqueId = randomUUID();
  const cleanFolder = folder.replace(/\/+$/g, '').replace(/^\/+/g, '') || 'uploads';
  const key = `${cleanFolder}/${uniqueId}-${cleanName}`;

  // Configure command
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    ContentType: contentType,
  });

  // Generate a PUT presigned URL valid for 10 minutes (600 seconds)
  const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 600 });

  // Construct final public URL
  const publicDomain = (publicUrl || '').replace(/\/+$/g, '');
  const fileUrl = publicDomain
    ? `${publicDomain}/${key}`
    : `https://${bucketName}.r2.cloudflarestorage.com/${key}`; // Fallback

  return {
    uploadUrl,
    fileUrl,
    key,
  };
}

/**
 * Uploads a buffer directly from the server to Cloudflare R2.
 * Returns the public URL of the uploaded file.
 */
export async function uploadBufferToR2(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is not configured on the server.');
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });

  await r2Client.send(command);

  const publicDomain = (publicUrl || '').replace(/\/+$/g, '');
  return publicDomain
    ? `${publicDomain}/${key}`
    : `https://${bucketName}.r2.cloudflarestorage.com/${key}`;
}

/**
 * Deletes an object from the Cloudflare R2 bucket.
 */
export async function deleteFromR2(keyOrUrl: string): Promise<boolean> {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is not configured on the server.');
  }

  // Extract the object key if a full URL is passed
  let key = keyOrUrl;
  if (publicUrl && keyOrUrl.startsWith(publicUrl)) {
    key = keyOrUrl.replace(publicUrl, '').replace(/^\/+/g, '');
  } else if (keyOrUrl.includes('.r2.cloudflarestorage.com/')) {
    const parts = keyOrUrl.split('.r2.cloudflarestorage.com/');
    key = parts[1] || keyOrUrl;
  }

  try {
    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    await r2Client.send(command);
    return true;
  } catch (error) {
    console.error(`Failed to delete object "${key}" from R2:`, error);
    return false;
  }
}
