// src/components/ImageUploader.tsx
import React, { useState, useRef } from 'react';
import { useImageUpload } from '#/hooks/useImageUpload';
import type { ImageUploaderProps } from '#/types/image-uploader.types';
import { cn } from '#/lib/utils';
import {
  UploadCloud,
  X,
  Move,
  Loader2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye
} from 'lucide-react';

export function ImageUploader({
  value = [],
  onChange,
  maxFiles = 10,
  maxFileSizeMB = 5,
  acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  folder = 'products',
  compression = {},
  disabled = false,
}: ImageUploaderProps) {
  const {
    files,
    uploadFiles,
    removeFile,
    retryUpload,
    reorderFiles,
    isUploading,
  } = useImageUpload({
    value,
    onChange,
    maxFiles,
    maxFileSizeMB,
    acceptedTypes,
    folder,
    compression,
  });

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isDragActive, setIsDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trigger file selection dialog
  const handleClick = () => {
    if (!disabled && !isUploading) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      uploadFiles(e.target.files);
    }
  };

  // Drag and drop events for the main dropzone
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragActive(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    if (!disabled && e.dataTransfer.files) {
      uploadFiles(e.dataTransfer.files);
    }
  };

  // Preview card drag and drop for reordering
  const handleCardDragStart = (e: React.DragEvent, index: number) => {
    if (disabled) return;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Transparent drag preview or standard behavior
  };

  const handleCardDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (disabled || draggedIndex === null || draggedIndex === index) return;
    setDragOverIndex(index);
  };

  const handleCardDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (disabled || draggedIndex === null) return;
    if (draggedIndex !== index) {
      reorderFiles(draggedIndex, index);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // Helper to format bytes to human-readable size
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="w-full space-y-4" dir="rtl">
      {/* Label and Info */}
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 px-1">
        <span>الصورة المصغرة الأولى ستكون الواجهة الرئيسية للمنتج</span>
        <span>
          الحد الأقصى: {maxFiles} صور • الحجم الأقصى: {maxFileSizeMB}MB
        </span>
      </div>

      {/* Main Upload Dropzone */}
      {files.length < maxFiles && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleClick}
          className={cn(
            "relative cursor-pointer overflow-hidden rounded-xl border-2 border-dashed p-8 text-center transition-all duration-300",
            isDragActive
              ? "border-violet-500 bg-violet-50/50 dark:bg-violet-950/20 scale-[1.01]"
              : "border-gray-200 hover:border-violet-400 bg-white hover:bg-gray-50/50 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-gray-900/50",
            disabled && "cursor-not-allowed opacity-60 hover:border-gray-200 hover:bg-white"
          )}
          role="button"
          tabIndex={0}
          aria-label="منطقة رفع الصور. اسحب وأفلت الصور هنا أو انقر للاختيار."
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleClick();
            }
          }}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept={acceptedTypes.join(',')}
            multiple
            className="hidden"
            disabled={disabled}
          />
          <div className="flex flex-col items-center justify-center gap-3">
            <div className={cn(
              "rounded-full p-3 transition-transform duration-300",
              isDragActive ? "bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 scale-110" : "bg-gray-100 dark:bg-gray-800 text-gray-400"
            )}>
              <UploadCloud className="size-7" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                اسحب الصور وأفلتها هنا، أو <span className="text-violet-600 dark:text-violet-400 hover:underline">تصفح الملفات</span>
              </p>
              <p className="text-xs text-gray-400">
                الملفات المدعومة: {acceptedTypes.map(t => t.split('/')[1].toUpperCase()).join(', ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Grid of Preview & Uploading Cards */}
      {files.length > 0 && (
        <div 
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
          role="list"
          aria-label="قائمة الصور المرفوعة"
        >
          {files.map((file, index) => {
            const previewUrl = file.url || (file.file ? URL.createObjectURL(file.file) : '');
            const savingsPercent = file.originalSize > 0 && file.size > 0
              ? Math.round(((file.originalSize - file.size) / file.originalSize) * 100)
              : 0;

            const isDragged = draggedIndex === index;
            const isDragOver = dragOverIndex === index;

            return (
              <div
                key={file.id}
                draggable={!disabled && file.status === 'completed'}
                onDragStart={(e) => handleCardDragStart(e, index)}
                onDragOver={(e) => handleCardDragOver(e, index)}
                onDrop={(e) => handleCardDrop(e, index)}
                onDragEnd={() => { setDraggedIndex(null); setDragOverIndex(null); }}
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-xl border border-gray-100 bg-gray-50 shadow-xs transition-all duration-200 dark:border-gray-800 dark:bg-gray-800",
                  isDragged && "opacity-40 scale-95",
                  isDragOver && "border-violet-500 ring-2 ring-violet-500/20 translate-y-[-2px]",
                  file.status === 'completed' && "cursor-grab active:cursor-grabbing"
                )}
                role="listitem"
                aria-label={`صورة رقم ${index + 1}: ${file.name}`}
              >
                {/* Image Preview */}
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={file.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400 dark:bg-gray-800">
                    <Eye className="size-8 opacity-40" />
                  </div>
                )}

                {/* Badge for Index (Order Indicator) */}
                <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-black/50 text-xs font-bold text-white backdrop-blur-xs">
                  {index + 1}
                </span>

                {/* Badges for Info (Dimensions and Savings) */}
                {file.status === 'completed' && (
                  <div className="absolute right-2 bottom-2 flex flex-col gap-1">
                    {file.width && file.height && (
                      <span className="inline-flex items-center rounded-sm bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        {file.width}×{file.height}
                      </span>
                    )}
                    {savingsPercent > 0 && (
                      <span className="inline-flex items-center rounded-sm bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-xs">
                        وفرت {savingsPercent}% ({formatBytes(file.originalSize - file.size)})
                      </span>
                    )}
                  </div>
                )}

                {/* Glassmorphic Overlay for Non-Completed States */}
                {file.status !== 'completed' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 p-3 text-center text-white backdrop-blur-xs">
                    {file.status === 'compressing' && (
                      <>
                        <Loader2 className="size-6 animate-spin text-violet-400" />
                        <span className="mt-2 text-xs font-medium">جاري الضغط...</span>
                      </>
                    )}
                    {file.status === 'signing' && (
                      <>
                        <Loader2 className="size-6 animate-spin text-amber-400" />
                        <span className="mt-2 text-xs font-medium">توقيع أمني...</span>
                      </>
                    )}
                    {file.status === 'uploading' && (
                      <div className="w-full px-2">
                        <Loader2 className="size-6 animate-spin text-sky-400 mx-auto" />
                        <span className="mt-2 block text-xs font-medium">رفع {file.progress}%</span>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                          <div
                            className="h-full bg-sky-400 transition-all duration-300"
                            style={{ width: `${file.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                    {file.status === 'error' && (
                      <div className="flex flex-col items-center justify-center px-1">
                        <AlertTriangle className="size-6 text-rose-500" />
                        <span className="mt-1.5 text-[10px] leading-tight font-medium text-rose-300 line-clamp-2">
                          {file.error}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); retryUpload(file.id); }}
                          className="mt-2 rounded-md bg-white/20 px-2 py-1 text-[10px] font-semibold hover:bg-white/30 transition-colors"
                        >
                          إعادة المحاولة
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Controls Overlay (Visible on Hover/Focus) */}
                {file.status === 'completed' && !disabled && (
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                    {/* Keyboard Reordering Controls */}
                    <div className="absolute top-2 left-2 flex gap-1">
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); reorderFiles(index, index - 1); }}
                          title="تحريك لليمين"
                          aria-label="تحريك لليمين"
                          className="flex size-7 items-center justify-center rounded-full bg-white text-gray-700 shadow-sm hover:bg-gray-100 transition-colors"
                        >
                          <ChevronRight className="size-4" />
                        </button>
                      )}
                      {index < files.length - 1 && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); reorderFiles(index, index + 1); }}
                          title="تحريك لليسار"
                          aria-label="تحريك لليسار"
                          className="flex size-7 items-center justify-center rounded-full bg-white text-gray-700 shadow-sm hover:bg-gray-100 transition-colors"
                        >
                          <ChevronLeft className="size-4" />
                        </button>
                      )}
                    </div>

                    {/* Drag handle icon */}
                    <div className="cursor-grab active:cursor-grabbing rounded-full bg-white/20 p-2 text-white hover:bg-white/30 transition-colors">
                      <Move className="size-5" />
                    </div>

                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeFile(file.id); }}
                      aria-label="حذف الصورة"
                      className="rounded-full bg-red-600 p-2 text-white shadow-md hover:bg-red-700 transition-colors"
                    >
                      <X className="size-5" />
                    </button>
                  </div>
                )}

                {/* Delete button for failed files */}
                {file.status === 'error' && !disabled && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removeFile(file.id); }}
                    aria-label="حذف ملف معطل"
                    className="absolute top-2 left-2 flex size-6 items-center justify-center rounded-full bg-red-600 text-white shadow-md hover:bg-red-700 transition-colors"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
