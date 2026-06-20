import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import tsconfigPaths from 'vite-tsconfig-paths'
    import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const config = defineConfig({
  plugins: [
    devtools(),
    tsconfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    tanstackStart(),
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    viteReact(),
  ],
  server: {
    // يحترم متغيّر PORT (تعيين تلقائي من أدوات المعاينة) ويبقى 3000 افتراضياً
    port: process.env.PORT ? Number(process.env.PORT) : 3000,
    watch: {
      // مخرجات graphify مولَّدة — لا تُعِد تحميل الخادم عند كل `graphify update`
      ignored: ['**/graphify-out/**'],
    },
  },
})

export default config
