import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite'
import react from '@vitejs/plugin-react'

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? ''
const isGitHubActions = process.env.GITHUB_ACTIONS === 'true'

const require = createRequire(import.meta.url)
const pdfjsRoot = path.dirname(require.resolve('pdfjs-dist/package.json'))

// pdf.js needs these directories at runtime: cmaps for CJK (CID-keyed) fonts,
// standard_fonts for PDFs that rely on the 14 non-embedded base fonts, and
// wasm for the image decoders. Serve them from node_modules in dev and copy
// them into dist on build so we don't vendor them into the repo.
const PDFJS_ASSET_DIRS = ['cmaps', 'standard_fonts', 'wasm'] as const

function pdfjsAssets(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'pdfjs-assets',
    configResolved(resolved) {
      config = resolved
    },
    configureServer(server) {
      const prefix = `${config.base}pdfjs/`
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0]
        if (!url?.startsWith(prefix)) {
          next()
          return
        }
        const rel = decodeURIComponent(url.slice(prefix.length))
        const file = path.join(pdfjsRoot, rel)
        if (path.relative(pdfjsRoot, file).startsWith('..')) {
          next()
          return
        }
        fs.readFile(file).then(
          (buf) => {
            res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
            res.end(buf)
          },
          () => next(),
        )
      })
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      await Promise.all(
        PDFJS_ASSET_DIRS.map((dir) =>
          fs.cp(path.join(pdfjsRoot, dir), path.join(outDir, 'pdfjs', dir), { recursive: true }),
        ),
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: isGitHubActions && repoName ? `/${repoName}/` : '/',
  plugins: [react(), pdfjsAssets()],
})
