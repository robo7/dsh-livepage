// DSH 0.2.3+ passes the authenticated PeerScope as the third handler argument.
// Older WebServer handlers must consult Connection themselves. Never infer a
// local owner from request headers, even for read-only files on loopback.
export function registerOwnerRoute(ctx, path, handler, { jsonError = false } = {}) {
  const connection = ctx.connection
  const legacy = typeof connection?.requestRejection === 'function'
  return ctx.webServer.register({
    kind: 'exact',
    path,
    auth: 'required',
    async handler(req, res, peer) {
      let status
      if (legacy) {
        try {
          status = await connection.requestRejection(req)
        } catch {
          status = 503
        }
      } else if (!peer || peer.signal?.aborted !== false) {
        status = 401
      } else if (peer.principal?.kind !== 'owner') {
        status = 403
      }
      if (status == null) return handler(req, res)
      res.statusCode = [401, 403, 503].includes(status) ? status : 503
      res.setHeader('cache-control', 'no-store')
      if (jsonError) {
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ ok: false }))
      } else res.end()
    },
  })
}

export function sameOrigin(req) {
  const { origin, host, 'sec-fetch-site': site } = req.headers || {}
  if (typeof origin !== 'string' || typeof host !== 'string' || (site && site !== 'same-origin')) return false
  try {
    const url = new URL(origin)
    return ['http:', 'https:'].includes(url.protocol) &&
      url.host.toLowerCase() === host.toLowerCase() && url.origin === origin
  } catch {
    return false
  }
}
