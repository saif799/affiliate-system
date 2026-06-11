// src/lib/image-processing.ts
import type { CompressionOptions } from '#/types/image-uploader.types';

/**
 * Validates a file's type and size client-side.
 * Returns an error message string if invalid, or null if valid.
 */
export function validateImageFile(
  file: File,
  maxFileSizeMB: number,
  acceptedTypes: string[]
): string | null {
  if (!acceptedTypes.includes(file.type)) {
    return `الملف "${file.name}" له نوع غير مدعوم (${file.type}). الأنواع المسموحة هي: ${acceptedTypes.map(t => t.split('/')[1]).join(', ')}`;
  }

  const maxBytes = maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
    return `الملف "${file.name}" حجمه كبير جداً (${fileSizeMB} MB). الحد الأقصى المسموح به هو ${maxFileSizeMB} MB.`;
  }

  return null;
}

/**
 * Retrieves the natural dimensions (width & height) of an image file.
 */
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve({ width: 0, height: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 }); // Fallback on failure
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

interface CompressionResult {
  file: File;
  width: number;
  height: number;
  savedBytes: number;
  originalSize: number;
}

/**
 * Compresses and resizes an image file client-side using HTML Canvas.
 * Can convert to WebP, preserve aspect ratio, and automatically skip
 * if the compressed file size would be larger than the original.
 */
export function compressAndResizeImage(
  file: File,
  options: CompressionOptions = {}
): Promise<CompressionResult> {
  const {
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 0.8,
    convertToWebP = true,
    skipIfOptimized = true,
  } = options;

  const originalSize = file.size;

  return new Promise((resolve, reject) => {
    // Return early if not running in the browser
    if (typeof window === 'undefined') {
      resolve({
        file,
        width: 0,
        height: 0,
        savedBytes: 0,
        originalSize,
      });
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      let needsResize = false;

      // Preserve aspect ratio while constraining width and height
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
        needsResize = true;
      }
      if (height > maxHeight) {
        width = Math.round((width * maxHeight) / height);
        height = maxHeight;
        needsResize = true;
      }

      // Skip compression if file is already WebP, doesn't need resize, and skipIfOptimized is enabled
      const isWebP = file.type === 'image/webp';
      if (skipIfOptimized && !needsResize && isWebP) {
        resolve({
          file,
          width: img.naturalWidth,
          height: img.naturalHeight,
          savedBytes: 0,
          originalSize,
        });
        return;
      }

      // Draw onto canvas for resizing and quality compression
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('تعذر إنشاء سياق الرسم ثنائي الأبعاد (Canvas 2D context)'));
        return;
      }

      // Draw the image
      ctx.drawImage(img, 0, 0, width, height);

      // Determine output mime type
      const outputType = convertToWebP ? 'image/webp' : file.type;

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('فشلت عملية ضغط الصورة (Blob creation failed)'));
            return;
          }

          // If compression results in a larger file and we didn't resize, keep the original
          if (skipIfOptimized && blob.size >= originalSize && !needsResize) {
            resolve({
              file,
              width: img.naturalWidth,
              height: img.naturalHeight,
              savedBytes: 0,
              originalSize,
            });
            return;
          }

          // Rename file with appropriate extension
          const originalName = file.name;
          const dotIndex = originalName.lastIndexOf('.');
          const baseName = dotIndex === -1 ? originalName : originalName.slice(0, dotIndex);
          const extension = convertToWebP ? '.webp' : originalName.slice(dotIndex);

          const compressedFile = new File([blob], `${baseName}${extension}`, {
            type: outputType,
            lastModified: Date.now(),
          });

          resolve({
            file: compressedFile,
            width,
            height,
            savedBytes: Math.max(0, originalSize - compressedFile.size),
            originalSize,
          });
        },
        outputType,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('فشل تحميل الصورة لإجراء عملية الضغط'));
    };

    img.src = url;
  });
}
