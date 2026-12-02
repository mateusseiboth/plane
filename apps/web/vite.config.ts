import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import * as dotenv from "dotenv";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, type Plugin, type ProxyOptions } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

dotenv.config({ path: path.resolve(__dirname, ".env") });

// Expose only vars starting with VITE_
const viteEnv = Object.keys(process.env)
  .filter((k) => k.startsWith("VITE_"))
  .reduce<Record<string, string>>((a, k) => {
    a[k] = process.env[k] ?? "";
    return a;
  }, {});

/**
 * O SDK de widgets não está no npm: a instância serve o tarball e o projeto de
 * exemplo em /sdk/. O build do SDK gera os arquivos em dist/publico/ (veja
 * packages/widget-sdk/scripts/empacotar.ts); aqui eles vão para public/sdk/, que
 * o Vite copia para build/client/sdk/ e serve em desenvolvimento.
 */
const copySdkDosWidgets = (): Plugin => {
  let isBuild = false;
  return {
    name: "copy-sdk-dos-widgets",
    configResolved(config) {
      isBuild = config.command === "build";
    },
    buildStart() {
      const origem = path.resolve(__dirname, "node_modules/@mateusseiboth/widgets-aviao/dist/publico");
      const destino = path.resolve(__dirname, "public/sdk");
      if (!existsSync(path.join(origem, "widgets-aviao.tgz"))) {
        const aviso = "SDK de widgets sem empacotar: rode o build de @mateusseiboth/widgets-aviao antes do web.";
        // No build a página de desenvolvedores apontaria para arquivos que não existem.
        if (isBuild) this.error(aviso);
        this.warn(aviso);
        return;
      }
      mkdirSync(destino, { recursive: true });
      cpSync(origem, destino, { recursive: true });
    },
  };
};

/**
 * Demonstração local (branch demo/chat-visual): `DEMO_BACKEND=https://...` faz o
 * servidor de desenvolvimento repassar a API e o chat para esse endereço, com o
 * mesmo caminho que o nginx da instância usa. Abra por `http://chat-demo.localhost:<porta>`:
 * em `localhost` puro o web liga o WebSocket direto na porta 8002.
 */
const DEMO_BACKEND = process.env.DEMO_BACKEND ?? "";
const buildProxyDaDemo = (): Record<string, ProxyOptions> | undefined => {
  if (!DEMO_BACKEND) return undefined;
  const repasse: ProxyOptions = {
    target: DEMO_BACKEND,
    changeOrigin: true,
    secure: true,
    cookieDomainRewrite: "",
    configure: (proxy) =>
      proxy.on("proxyReq", (req) => {
        req.setHeader("origin", DEMO_BACKEND);
        req.setHeader("referer", `${DEMO_BACKEND}/`);
      }),
  };
  // Stack local: o chat roda à parte (DEMO_CHAT_BACKEND) e sem o prefixo do nginx.
  const chat = process.env.DEMO_CHAT_BACKEND;
  const chatLocal = chat && {
    "/chat-api": { ...repasse, target: chat, rewrite: (p: string) => p.replace(/^\/chat-api/, "") },
    "/chat-ws": { ...repasse, target: chat, ws: true, rewrite: (p: string) => p.replace(/^\/chat-ws/, "/ws") },
  };
  // Na instância o nginx reescreve /api/* para /api/v1/*; a stack local não tem nginx.
  const api: ProxyOptions = chat
    ? { ...repasse, rewrite: (p: string) => p.replace(/^\/api\/(?!v1\/)/, "/api/v1/") }
    : repasse;
  return {
    "/api": api,
    "/auth": repasse,
    ...(chatLocal || { "/chat-api": repasse, "/chat-ws": { ...repasse, ws: true } }),
  };
};

export default defineConfig(() => ({
  define: {
    "process.env": JSON.stringify(viteEnv),
  },
  build: {
    assetsInlineLimit: 0,
  },
  plugins: [
    copySdkDosWidgets(),
    reactRouter(),
    tsconfigPaths({ projects: [path.resolve(__dirname, "tsconfig.json")] }),
  ],
  resolve: {
    alias: {
      // Next.js compatibility shims used within web
      "next/link": path.resolve(__dirname, "app/compat/next/link.tsx"),
      "next/navigation": path.resolve(__dirname, "app/compat/next/navigation.ts"),
      "next/script": path.resolve(__dirname, "app/compat/next/script.tsx"),
    },
    dedupe: ["react", "react-dom", "@headlessui/react"],
  },
  server: {
    host: "127.0.0.1",
    allowedHosts: [".localhost"],
    proxy: buildProxyDaDemo(),
  },
  // No SSR-specific overrides needed; alias resolves to ESM build
}));
