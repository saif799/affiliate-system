// src/types/image-uploader.types.ts

export type UploadStatus =
  | 'idle'
  | 'compressing'
  | 'signing'
  | 'uploading'
  | 'completed'
  | 'error';

export interface UploadingFile {
  id: string; // unique local ID or the R2 public URL once uploaded
  file?: File; // current file object (could be compressed)
  name: string; // original filename sanitized
  size: number; // compressed file size in bytes (or original size if not compressed)
  originalSize: number; // size before compression in bytes
  width?: number; // image width in pixels
  height?: number; // image height in pixels
  progress: number; // 0 to 100
  status: UploadStatus;
  error?: string;
  url?: string; // final public URL
  xhr?: XMLHttpRequest; // reference to abort active upload if removed
}

export interface CompressionOptions {
  maxWidth?: number; // max width in pixels
  maxHeight?: number; // max height in pixels
  quality?: number; // compression quality 0 to 1
  convertToWebP?: boolean; // convert to WebP
  skipIfOptimized?: boolean; // skip if original is already optimized/smaller
}

export interface ImageUploaderProps {
  value?: string[]; // array of uploaded image URLs
  onChange?: (urls: string[]) => void; // callback when URLs change (add/remove/reorder)
  maxFiles?: number; // default: 10
  maxFileSizeMB?: number; // default: 5
  acceptedTypes?: string[]; // default: ['image/jpeg', 'image/png', 'image/webp']
  folder?: string; // R2 directory/folder prefix, e.g., 'products' or 'avatars'
  compression?: CompressionOptions;
  disabled?: boolean;
}
