import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'weapp-vite/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@yunlefun-home/air-conditioner-core': fileURLToPath(
        new URL('../../packages/core/src/index.ts', import.meta.url),
      ),
    },
  },
  weapp: {
    srcRoot: 'src',
    platform: 'weapp',
    copy: {
      include: ['assets/**/*'],
    },
  },
})
