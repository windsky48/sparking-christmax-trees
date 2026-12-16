import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { onRequest as create } from './cloud-functions/api/tree.js'
import { onRequest as show } from './cloud-functions/api/tree/[id].js'
import { onRequest as submit } from './cloud-functions/api/tree/[id]/messages.js'
import { onRequest as pending } from './cloud-functions/api/tree/[id]/pending.js'
import { onRequest as review } from './cloud-functions/api/message/[id]/review.js'
import { ownerMessages, ownerRenameTree, ownerDeleteMessage, adminLogin, adminTrees, adminMessages,
  adminDeleteTree, adminDeleteMessage } from './server/handlers.js'

const routes = [
  [/^\/api\/tree$/, create],
  [/^\/api\/tree\/([^/]+)$/, show],
  [/^\/api\/tree\/([^/]+)\/messages$/, submit],
  [/^\/api\/tree\/([^/]+)\/pending$/, pending],
  [/^\/api\/message\/([^/]+)\/review$/, review],
  [/^\/api\/tree\/([^/]+)\/manage$/, ownerMessages],
  [/^\/api\/tree\/([^/]+)\/name$/, ownerRenameTree],
  [/^\/api\/message\/([^/]+)\/delete$/, ownerDeleteMessage],
  [/^\/api\/site-admin\/login$/, adminLogin],
  [/^\/api\/site-admin\/trees$/, adminTrees],
  [/^\/api\/site-admin\/tree\/([^/]+)\/messages$/, adminMessages],
  [/^\/api\/site-admin\/tree\/([^/]+)\/delete$/, adminDeleteTree],
  [/^\/api\/site-admin\/message\/([^/]+)\/delete$/, adminDeleteMessage],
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
      if (size > 75 * 1024) {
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
