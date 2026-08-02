const { createProxyMiddleware } = require("http-proxy-middleware");

// Proxy SEO files at the root through to the backend so /sitemap.xml and
// /robots.txt work without changing ingress rules.
module.exports = function (app) {
  const target = "http://localhost:8001";
  app.use("/sitemap.xml", createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: () => "/api/sitemap.xml",
  }));
  app.use("/robots.txt", createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: () => "/api/robots.txt",
  }));
};
