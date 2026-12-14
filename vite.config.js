import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { onRequest as create } from './cloud-functions/api/tree.js'
import { onRequest as show } from './cloud-functions/api/tree/[id].js'
import { onRequest as submit } from './cloud-functions/api/tree/[id]/messages.js'
import { onRequest as pending } from './cloud-functions/api/tree/[id]/pending.js'
import { onRequest as review } from './cloud-functions/api/message/[id]/review.js'

const routes = [
  [/^\/api\/tree$/, create],
  [/^\/api\/tree\/([^/]+)$/, show],
  [/^\/api\/tree\/([^/]+)\/messages$/, submit],
  [/^\/api\/tree\/([^/]+)\/pending$/, pending],
  [/^\/api\/message\/([^/]+)\/review$/, review],
]
function localApi(server) {
  const env = loadEnv(server.config.mode, process.cwd(), '')
  server.middlewares.use('/api', async (req, res) => {
    const url = new URL('/api' + req.url, 'http://localhost')
    const pair = routes.find(([pattern]) => pattern.test(url.pathname))
    if (!pair) {
      res.writeHead(404)
      res.end()
      return
    }
    const [pattern, handler] = pair
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 24576) {
        res.writeHead(413)
        res.end(JSON.stringify({ error: '请求过大' }))
        return
      }
      chunks.push(chunk)
    }
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: size ? Buffer.concat(chunks) : undefined,
    })
    const response = await handler({ request, env, params: { id: pattern.exec(url.pathname)[1] } })
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(await response.text())
  })
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'local-makers', configureServer: localApi, configurePreviewServer: localApi },
  ],
})
