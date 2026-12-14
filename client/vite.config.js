import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function buildSecurityHeaders({ allowInlineScript }) {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Content-Security-Policy": [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      `script-src 'self'${allowInlineScript ? " 'unsafe-inline'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://images.unsplash.com http://127.0.0.1:3000 http://localhost:3000",
      "font-src 'self' data:",
      "connect-src 'self' ws://127.0.0.1:5173 ws://localhost:5173 http://127.0.0.1:3000 http://localhost:3000",
    ].join("; "),
  };
}

export default defineConfig(({ isPreview }) => ({
  plugins: [react()],
  envDir: "..",
  // The dev server needs inline scripts for React Fast Refresh; the built app does not.
  server: { headers: buildSecurityHeaders({ allowInlineScript: true }) },
  preview: { headers: buildSecurityHeaders({ allowInlineScript: false }) },
}));
