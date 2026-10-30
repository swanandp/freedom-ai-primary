/// <reference types="vitest" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import devServer, { defaultOptions } from "@hono/vite-dev-server";
import nodeAdapter from "@hono/vite-dev-server/node";
import build from "@hono/vite-build/node";
// import devCerts from "office-addin-dev-certs";
import path from "path";
import type { UserConfig } from "vite";
import svgr from "vite-plugin-svgr";
import jotaiDebugLabel from "jotai/babel/plugin-debug-label";
import jotaiReactRefresh from "jotai/babel/plugin-react-refresh";

// async function getHttpsOptions() {
//   // used to manage certificates for development server using https://localhost.
//   const httpsOptions = await devCerts.getHttpsServerOptions();

//   return {
//     ca: httpsOptions.ca,
//     key: httpsOptions.key,
//     cert: httpsOptions.cert,
//   };
// }

const alias = {
  "@": path.resolve(__dirname, "./src"),
  "@backend": path.resolve(__dirname, "./src/backend"),
  "@frontend": path.resolve(__dirname, "./src/frontend"),
  "@shared": path.resolve(__dirname, "./src/shared"),
};

// TODO: Integrate https://www.npmjs.com/package/@aldiand/vite-plugin-office-addin

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const loadedEnv = loadEnv(mode, process.cwd(), "");
  process.env = {
    ...process.env,
    ...loadedEnv,
  };

  const baseConfig: UserConfig = {
    resolve: {
      alias,
    },
    test: {
      globals: true,
      reporters: ["default", "html"],
      coverage: {
        enabled: true,
        provider: "v8",
        include: ["**/frontend/**", "**/backend/**"],
        reportsDirectory: "./coverage",
      },
      projects: [
        {
          test: {
            name: "frontend",
            environment: "jsdom",
            setupFiles: ["./src/frontend/test/setup.ts"],
            include: [
              "./src/frontend/**/__tests__/**/*.{test,spec}.{js,ts,jsx,tsx}",
              "./src/frontend/**/*.{test,spec}.{js,ts,jsx,tsx}",
            ],
            exclude: ["**/node_modules/**", "**/dist/**"],
          },
          resolve: {
            alias,
          },
        },
        {
          test: {
            name: "backend",
            environment: "node",
            setupFiles: ["./src/backend/test/setup.ts"],
            include: [
              "./src/backend/**/__tests__/**/*.{test,spec}.{js,ts}",
              "./src/backend/**/*.{test,spec}.{js,ts}",
            ],
            exclude: ["**/node_modules/**", "**/dist/**"],
          },
          resolve: {
            alias,
          },
        },
      ],
    },
  };

  if (mode === "frontend") {
    return {
      ...baseConfig,
      esbuild: {
        jsxImportSource: "react",
      },
      build: {
        sourcemap: true,
        manifest: true,
        rollupOptions: {
          input: [
            "./src/frontend/entry.tsx",
            "./src/frontend/dialog-entry.tsx",
            "./src/frontend/styles/global.css",
          ],
          output: {
            entryFileNames: () => {
              return "assets/[name]-[hash].js";
            },
            chunkFileNames: "assets/[hash].js",
            assetFileNames: "assets/[hash][extname]",
          },
        },
      },
      plugins: [
        react({ babel: { plugins: [jotaiDebugLabel, jotaiReactRefresh] } }),
        tailwindcss(),
        // TODO: The plugin isn't working as expected out of the box. The hono server is returning 404 for .svg files.
        // We can either remove this plugin altogether - which was Vite recommends here - https://vite.dev/guide/performance.html#use-lesser-or-native-tooling
        // "Don't transform SVGs into UI framework components (React, Vue, etc.). Import them as strings or URLs instead"
        // OR we can fix this later for better DX. SVG files are present in @frontend/assets/icons directory to test.
        svgr({
          svgrOptions: {
            plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"],
          },
          include: "**/*.svg?react",
        }),
      ],
    };
  }

  return {
    ...baseConfig,
    server: {
      // https: mode !== "production" ? await getHttpsOptions() : undefined,
      host: true,
      allowedHosts: [
        "localhost",
        "127.0.0.1",
      ],
    },
    build: {
      commonjsOptions: {
        transformMixedEsModules: true,
      },
      sourcemap: true,
    },
    plugins: [
      // SSR plugins only for development, not tests
      ...(process.env.NODE_ENV !== "test"
        ? [
            devServer({
              entry: "./src/index.tsx",
              adapter: nodeAdapter,
              exclude: [
                ...defaultOptions.exclude,
                /[?&]import[^&]*(&react)?$/, // For SVG imports
              ],
            }),
            build({
              entry: ["./src/index.tsx"],
              port: parseInt(loadedEnv?.PORT) || 5173,
              external: [
                "node-abort-controller",
                "@prisma/client",
                "@azure/storage-blob",
                "mammoth",
                "pdf-parse",
                "@hono/prometheus",
              ],
              staticPaths: ["/assets/*"],
              staticRoot: "./dist",
            }),
          ]
        : []),
      react({ babel: { plugins: [jotaiDebugLabel, jotaiReactRefresh] } }),
      tailwindcss(),
      svgr({
        svgrOptions: {
          plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"],
        },
        include: "**/*.svg?react",
      }),
    ],
  };
});
