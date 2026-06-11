// src/routes/upload-demo.tsx
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ImageUploader } from '#/components/ImageUploader';
import { Info, Image as ImageIcon, Code, Sparkles, Sliders } from 'lucide-react';

// @ts-ignore
export const Route = createFileRoute('/upload-demo')({
  component: UploadDemo,
});

function UploadDemo() {
  const [images, setImages] = useState<string[]>([
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=60',
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=60'
  ]);
  
  // Settings for testing various API configurations
  const [maxFiles, setMaxFiles] = useState<number>(5);
  const [maxFileSizeMB, setMaxFileSizeMB] = useState<number>(3);
  const [quality, setQuality] = useState<number>(0.8);
  const [convertToWebP, setConvertToWebP] = useState<boolean>(true);

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8 dark:from-gray-950 dark:to-gray-900" dir="rtl">
      <div className="mx-auto max-w-5xl space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-6 dark:border-gray-800">
          <div>
            <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
              <Sparkles className="size-5" />
              <span className="text-xs font-semibold tracking-wider uppercase">مكون جديد قابل لإعادة الاستخدام</span>
            </div>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
              مكون رفع الصور التفاعلي (ImageUploader)
            </h1>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              مكون متكامل يدعم الضغط التلقائي، تغيير المقاسات، التحويل إلى WebP، إعادة الترتيب بالسحب والإفلات، والرفع المباشر إلى Cloudflare R2.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Settings Panel */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900 lg:col-span-1 space-y-6">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-3 dark:border-gray-800">
              <Sliders className="size-5 text-gray-400" />
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">إعدادات المكون (Props API)</h2>
            </div>

            {/* Max Files */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                الحد الأقصى للملفات ({maxFiles})
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={maxFiles}
                onChange={(e) => setMaxFiles(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700 accent-violet-600"
              />
            </div>

            {/* Max File Size */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                الحجم الأقصى للملف ({maxFileSizeMB} MB)
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={maxFileSizeMB}
                onChange={(e) => setMaxFileSizeMB(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700 accent-violet-600"
              />
            </div>

            {/* Compression Quality */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                جودة ضغط الصورة ({quality * 100}%)
              </label>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700 accent-violet-600"
              />
            </div>

            {/* Convert to WebP */}
            <div className="flex items-center justify-between py-2 border-t border-gray-100 dark:border-gray-800">
              <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">تحويل تلقائي إلى WebP</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertToWebP}
                  onChange={(e) => setConvertToWebP(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-hidden rounded-full peer dark:bg-gray-700 peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-violet-600"></div>
              </label>
            </div>
            
            {/* Note box */}
            <div className="rounded-lg bg-blue-50/50 p-4 dark:bg-blue-950/20 border border-blue-100/50 dark:border-blue-900/30 flex gap-2">
              <Info className="size-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-blue-700 dark:text-blue-300">
                تأكد من ضبط متغيّرات بيئة Cloudflare R2 لتفعيل التوقيع الأمني والرفع المباشر بنجاح. في حال عدم وجودها، سيتم إظهار رسالة خطأ عند محاولة الرفع.
              </p>
            </div>
          </div>

          {/* Interactive ImageUploader Area */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900 lg:col-span-2 space-y-6">
            <div className="flex items-center gap-2 border-b border-gray-100 pb-3 dark:border-gray-800">
              <ImageIcon className="size-5 text-violet-500" />
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">التجربة الحية (Live Playground)</h2>
            </div>

            {/* Component Mounting */}
            <ImageUploader
              value={images}
              onChange={setImages}
              maxFiles={maxFiles}
              maxFileSizeMB={maxFileSizeMB}
              folder="products"
              acceptedTypes={['image/jpeg', 'image/png', 'image/webp']}
              compression={{
                quality,
                convertToWebP,
                maxWidth: 1600,
                maxHeight: 1200,
                skipIfOptimized: true
              }}
            />

            {/* Real-time State Logs */}
            <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <Code className="size-4.5 text-gray-400" />
                <h3 className="text-xs font-bold text-gray-700 dark:text-gray-300">قائمة روابط الصور المستلمة (State Logs)</h3>
              </div>
              <div className="rounded-lg bg-gray-900 p-4 font-mono text-xs text-emerald-400 overflow-x-auto dark:bg-black border border-gray-800">
                <pre>{JSON.stringify(images, null, 2)}</pre>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
