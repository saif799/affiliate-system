// src/hooks/useImageUpload.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import type { UploadingFile, CompressionOptions } from '#/types/image-uploader.types';
import { validateImageFile, compressAndResizeImage, getImageDimensions } from '#/lib/image-processing';
import { getPresignedUrlFn, deleteImageFn } from '#/server/functions/r2-actions';

interface UseImageUploadProps {
  value?: string[];
  onChange?: (urls: string[]) => void;
  maxFiles: number;
  maxFileSizeMB: number;
  acceptedTypes: string[];
  folder: string;
  compression?: CompressionOptions;
}

export function useImageUpload({
  value = [],
  onChange,
  maxFiles,
  maxFileSizeMB,
  acceptedTypes,
  folder,
  compression = {},
}: UseImageUploadProps) {
  const [files, setFiles] = useState<UploadingFile[]>([]);
  const valueRef = useRef<string[]>(value);

  // Sync ref to prevent stale closure issues
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  // Synchronize internal state with external value changes
  useEffect(() => {
    const urls = valueRef.current || [];

    setFiles((prev) => {
      // Filter out completed local files that have been removed externally
      let updated = prev.filter((f) => {
        if (f.status !== 'completed') return true;
        return urls.includes(f.url!);
      });

      // Add files for new external URLs
      const existingUrlsOrIds = new Set(prev.map((f) => f.url || f.id));
      urls.forEach((url) => {
        if (!existingUrlsOrIds.has(url)) {
          updated.push({
            id: url,
            name: url.substring(url.lastIndexOf('/') + 1) || 'image',
            size: 0,
            originalSize: 0,
            progress: 100,
            status: 'completed',
            url: url,
          });
        }
      });

      // Sort completed items to match the order of the parent 'value' array.
      // Active uploads are placed at the end of the list.
      const completedMap = new Map(updated.filter(f => f.status === 'completed').map(f => [f.url, f]));
      const nonCompleted = updated.filter(f => f.status !== 'completed');

      const sortedCompleted: UploadingFile[] = [];
      urls.forEach((url) => {
        const fileObj = completedMap.get(url);
        if (fileObj) {
          sortedCompleted.push(fileObj);
        }
      });

      return [...sortedCompleted, ...nonCompleted];
    });
  }, [value]);

  // Helper to update state of a single file
  const setFileState = useCallback((id: string, partial: Partial<UploadingFile>) => {
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...partial } : f)));
  }, []);

  // Helper to trigger parent onChange with the latest list of completed URLs
  const triggerOnChange = useCallback((currentFiles: UploadingFile[]) => {
    const completedUrls = currentFiles
      .filter((f) => f.status === 'completed' && f.url)
      .map((f) => f.url!);
    
    if (JSON.stringify(valueRef.current) !== JSON.stringify(completedUrls)) {
      onChange?.(completedUrls);
    }
  }, [onChange]);

  // Process and upload a single file
  const processAndUploadSingleFile = useCallback(async (item: UploadingFile) => {
    setFileState(item.id, { status: 'compressing', progress: 0, error: undefined });

    if (!item.file) {
      setFileState(item.id, { status: 'error', error: 'لم يتم العثور على الملف المحلي.' });
      return;
    }

    let processedFile = item.file;
    let width = item.width;
    let height = item.height;
    let size = item.size;
    let originalSize = item.originalSize;

    try {
      // 1. Validate size and type
      const validationError = validateImageFile(item.file, maxFileSizeMB, acceptedTypes);
      if (validationError) {
        throw new Error(validationError);
      }

      // 2. Compress and resize
      const result = await compressAndResizeImage(item.file, compression);
      processedFile = result.file;
      width = result.width;
      height = result.height;
      size = result.file.size;
      originalSize = result.originalSize;

      // 3. Fallback to read dimensions if compression was skipped
      if (!width || !height) {
        const dims = await getImageDimensions(processedFile);
        width = dims.width;
        height = dims.height;
      }

      // Update state with compressed file and dimensions, and update status to signing
      setFileState(item.id, {
        file: processedFile,
        size,
        originalSize,
        width,
        height,
        status: 'signing',
      });

      // 4. Secure signed URL from backend server function
      const presignedData = await getPresignedUrlFn({
        data: {
          filename: processedFile.name,
          contentType: processedFile.type,
          fileSize: processedFile.size,
          folder,
          maxSizeMB: maxFileSizeMB,
          acceptedTypes,
        }
      });

      const { uploadUrl, fileUrl } = presignedData;

      // 5. Direct upload to Cloudflare R2 using XMLHttpRequest
      setFileState(item.id, { status: 'uploading' });

      const xhr = new XMLHttpRequest();
      setFileState(item.id, { xhr });

      xhr.open('PUT', uploadUrl, true);
      xhr.setRequestHeader('Content-Type', processedFile.type);

      // Track progress
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          setFileState(item.id, { progress: percent });
        }
      });

      // Success / failure handler
      xhr.onload = () => {
        if (xhr.status === 200) {
          setFiles((prev) => {
            const nextFiles = prev.map((f) =>
              f.id === item.id
                ? { ...f, status: 'completed' as const, progress: 100, url: fileUrl, xhr: undefined }
                : f
            );
            triggerOnChange(nextFiles);
            return nextFiles;
          });
        } else {
          setFileState(item.id, {
            status: 'error',
            error: `فشل الرفع (R2 Error Code: ${xhr.status})`,
            xhr: undefined,
          });
        }
      };

      xhr.onerror = () => {
        setFileState(item.id, {
          status: 'error',
          error: 'فشل الاتصال بالخادم أثناء رفع الملف.',
          xhr: undefined,
        });
      };

      xhr.send(processedFile);

    } catch (err: any) {
      console.error(`Error uploading file "${item.name}":`, err);
      setFileState(item.id, {
        status: 'error',
        error: err.message || 'فشل غير متوقع في معالجة أو رفع الملف.',
        xhr: undefined,
      });
    }
  }, [maxFileSizeMB, acceptedTypes, compression, folder, setFileState, triggerOnChange]);

  // Upload multiple files
  const uploadFiles = useCallback(async (fileList: File[] | FileList) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    let allowedCount = 0;
    setFiles((prev) => {
      const remainingSlots = maxFiles - prev.length;
      allowedCount = Math.min(incoming.length, remainingSlots);

      if (allowedCount <= 0) {
        alert(`لا يمكن إضافة المزيد من الصور. الحد الأقصى هو ${maxFiles} صور.`);
        return prev;
      }

      const filesToProcess = incoming.slice(0, allowedCount);
      const newUploadingFiles: UploadingFile[] = filesToProcess.map((file) => {
        const localId = Math.random().toString(36).substring(2, 9);
        return {
          id: localId,
          file,
          name: file.name,
          size: file.size,
          originalSize: file.size,
          progress: 0,
          status: 'idle',
        };
      });

      // Process them asynchronously after state update
      setTimeout(() => {
        newUploadingFiles.forEach((item) => {
          processAndUploadSingleFile(item);
        });
      }, 0);

      return [...prev, ...newUploadingFiles];
    });
  }, [maxFiles, processAndUploadSingleFile]);

  // Remove a file (canceling active upload, deleting from state, and deleting from R2)
  const removeFile = useCallback(async (id: string) => {
    let fileToRemove: UploadingFile | undefined;

    setFiles((prev) => {
      fileToRemove = prev.find((f) => f.id === id);
      if (fileToRemove?.xhr) {
        fileToRemove.xhr.abort(); // Cancel XMLHttp request in flight
      }

      const nextFiles = prev.filter((f) => f.id !== id);
      triggerOnChange(nextFiles);
      return nextFiles;
    });

    // If already fully uploaded to R2, execute delete server function
    if (fileToRemove && fileToRemove.status === 'completed' && fileToRemove.url) {
      try {
        await deleteImageFn({ data: { urlOrKey: fileToRemove.url } });
      } catch (err) {
        console.error('فشل حذف الملف من الخادم السحابي R2:', fileToRemove.url, err);
      }
    }
  }, [triggerOnChange]);

  // Retry a failed file upload
  const retryUpload = useCallback(async (id: string) => {
    const target = files.find((f) => f.id === id);
    if (target) {
      await processAndUploadSingleFile(target);
    }
  }, [files, processAndUploadSingleFile]);

  // Reorder files inside the uploader
  const reorderFiles = useCallback((draggedIndex: number, targetIndex: number) => {
    setFiles((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(draggedIndex, 1);
      updated.splice(targetIndex, 0, moved);

      triggerOnChange(updated);
      return updated;
    });
  }, [triggerOnChange]);

  const isUploading = files.some(
    (f) => f.status === 'compressing' || f.status === 'signing' || f.status === 'uploading'
  );

  return {
    files,
    uploadFiles,
    removeFile,
    retryUpload,
    reorderFiles,
    isUploading,
  };
}
