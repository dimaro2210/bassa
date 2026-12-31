import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { brotliCompress, constants, gzip } from 'node:zlib'
import { promisify } from 'node:util'
import type { Plugin } from 'vite'

const TEXT = /\.(js|css|svg|json|webmanifest)$/
const br = promisify(brotliCompress)
const gz = promisify(gzip)

/** Writes .br and .gz copies next to text files. WhiteNoise serves them automatically. */
export default function compress(): Plugin {
  let outDir = ''
  return {
    name: 'compress-assets',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const files = await readdir(outDir, { recursive: true })
      await Promise.all(
        files
          .filter((file) => TEXT.test(file))
          .map(async (file) => {
            const full = path.join(outDir, file)
            const data = await readFile(full)
            if (data.length < 1024) return
            await writeFile(`${full}.br`, await br(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }))
            await writeFile(`${full}.gz`, await gz(data, { level: 9 }))
          }),
      )
    },
  }
}
