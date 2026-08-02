const { createProxyMiddleware } = require("http-proxy-middleware");

const target = "http://localhost:8001";

// Emergent Support Option A (preview): proxy the blog + SEO paths through
// to FastAPI so it can server-render real HTML (with title, meta, JSON-LD,
// article body) and issue real HTTP 301 responses for slug changes.
module.exports = function (app) {
  const rewriteBlog = (path) => `/blog${path.replace(/^\/blog/, "")}`;
  const rewriteEnBlog = (path) => `/en/blog${path.replace(/^\/en\/blog/, "")}`;

  app.use(
    ["/blog", "/blog/*"],
    createProxyMiddleware({
      target,
      changeOrigin: true,
      selfHandleResponse: false,
      pathRewrite: rewriteBlog,
    }),
  );

  app.use(
    ["/en/blog", "/en/blog/*"],
    createProxyMiddleware({
      target,
      changeOrigin: true,
      selfHandleResponse: false,
      pathRewrite: rewriteEnBlog,
    }),
  );

  app.use("/sitemap.xml", createProxyMiddleware({ target, changeOrigin: true, pathRewrite: () => "/api/sitemap.xml" }));
  app.use("/robots.txt", createProxyMiddleware({ target, changeOrigin: true, pathRewrite: () => "/api/robots.txt" }));
};
