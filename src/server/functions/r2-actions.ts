// src/server/functions/r2-actions.ts
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { getPresignedUploadUrl, deleteFromR2 } from '#/server/r2';
import { getSession } from '#/lib/session';

// Schema for signing request inputs
const SignRequestSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  fileSize: z.number().positive(),
  folder: z.string().optional().default('uploads'),
  maxSizeMB: z.number().optional().default(5),
  acceptedTypes: z.array(z.string()).optional().default(['image/jpeg', 'image/png', 'image/webp']),
});

// Schema for delete request inputs
const DeleteRequestSchema = z.object({
  urlOrKey: z.string().min(1),
});

/**
 * Server function to generate a secure presigned upload URL for Cloudflare R2.
 */
export const getPresignedUrlFn = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => SignRequestSchema.parse(input))
  .handler(async ({ data }) => {
    // Enforce authentication check
    const session = await getSession();
    if (!session) {
      throw new Error('Unauthorized: You must be logged in to upload images.');
    }

    try {
      const response = await getPresignedUploadUrl({
        filename: data.filename,
        contentType: data.contentType,
        fileSize: data.fileSize,
        folder: data.folder,
        allowedTypes: data.acceptedTypes,
        maxSizeMB: data.maxSizeMB,
      });

      return response;
    } catch (error: any) {
      console.error('[getPresignedUrlFn] Error generating presigned URL:', error);
      throw new Error(error.message || 'Failed to generate upload signature');
    }
  });

/**
 * Server function to securely delete an object from Cloudflare R2.
 */
export const deleteImageFn = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => DeleteRequestSchema.parse(input))
  .handler(async ({ data }) => {
    // Enforce authentication check
    const session = await getSession();
    if (!session) {
      throw new Error('Unauthorized: You must be logged in to delete images.');
    }

    try {
      const success = await deleteFromR2(data.urlOrKey);
      return { success };
    } catch (error: any) {
      console.error('[deleteImageFn] Error deleting image:', error);
      throw new Error(error.message || 'Failed to delete image from storage.');
    }
  });
