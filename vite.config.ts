import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const require = createRequire(import.meta.url)

let sourceTags: ((...args: unknown[]) => PluginOption) | null = null

try {
  const mod = require(resolve(process.cwd(), '.vite-source-tags.js')) as { sourceTags?: (...args: unknown[]) => PluginOption }
  sourceTags = mod.sourceTags ?? null
} catch {
  // Optional local file generated in some environments; ignore if absent.
}

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/ALY-DASH/' : '/',
  plugins: [
    react(),
    tailwindcss(),
    typeof sourceTags === 'function' ? (sourceTags() as PluginOption) : null,
  ].filter(Boolean),
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
})
