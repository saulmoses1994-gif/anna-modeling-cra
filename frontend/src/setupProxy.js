const { createProxyMiddleware } = require("http-proxy-middleware");

const target = "http://localhost:8001";

// Emergent Support Option A (preview): proxy the blog + SEO paths through
// to FastAPI so it can server-render real HTML (with title, meta, JSON-LD,
// article body) and issue real HTTP 301 responses for slug changes.
//
// selfHandleResponse:true is critical: it prevents webpack-dev-server's
// historyApiFallback from converting FastAPI 404 / 301 responses into the
// SPA index.html shell. We stream the upstream response verbatim.
function makeBlogProxy(rewrite) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    selfHandleResponse: true,
    pathRewrite: rewrite,
    onProxyRes(proxyRes, req, res) {
      res.statusCode = proxyRes.statusCode || 502;
      // Copy headers verbatim (skip hop-by-hop headers)
      const skip = new Set([
        "connection",
        "keep-alive",
        "proxy-authenticate",
        "proxy-authorization",
        "te",
        "trailer",
        "transfer-encoding",
        "upgrade",
        "content-length",
      ]);
      Object.keys(proxyRes.headers || {}).forEach((k) => {
        if (!skip.has(k.toLowerCase())) {
          res.setHeader(k, proxyRes.headers[k]);
        }
      });
      proxyRes.pipe(res);
    },
    onError(err, req, res) {
      res.statusCode = 502;
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.end(`Blog upstream error: ${err.message}`);
    },
  });
}

module.exports = function (app) {
  app.use(
    ["/blog", "/blog/*"],
    makeBlogProxy((path) => `/blog${path.replace(/^\/blog/, "")}`),
  );

  app.use(
    ["/en/blog", "/en/blog/*"],
    makeBlogProxy((path) => `/en/blog${path.replace(/^\/en\/blog/, "")}`),
  );

  app.use(
    "/sitemap.xml",
    createProxyMiddleware({
      target,
      changeOrigin: true,
      selfHandleResponse: true,
      pathRewrite: () => "/api/sitemap.xml",
      onProxyRes(proxyRes, req, res) {
        res.statusCode = proxyRes.statusCode || 502;
        Object.keys(proxyRes.headers || {}).forEach((k) => {
          if (k.toLowerCase() !== "content-length") res.setHeader(k, proxyRes.headers[k]);
        });
        proxyRes.pipe(res);
      },
    }),
  );
  app.use(
    "/robots.txt",
    createProxyMiddleware({
      target,
      changeOrigin: true,
      selfHandleResponse: true,
      pathRewrite: () => "/api/robots.txt",
      onProxyRes(proxyRes, req, res) {
        res.statusCode = proxyRes.statusCode || 502;
        Object.keys(proxyRes.headers || {}).forEach((k) => {
          if (k.toLowerCase() !== "content-length") res.setHeader(k, proxyRes.headers[k]);
        });
        proxyRes.pipe(res);
      },
    }),
  );
};
