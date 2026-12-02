// Asset storage abstraction. Files go to an S3-compatible bucket when one is
// configured (Instance.configurations.s3 — e.g. Magalu Cloud, AWS, MinIO),
// otherwise to local disk (the default). Bun's native S3 client speaks the
// S3 API, so any S3-compatible endpoint works with just endpoint+region+keys.

import prisma from "@db";
import { existsSync, mkdirSync } from "fs";
import { mkdir, readFile, rm, writeFile } from "fs/promises";
import path from "path";
import { buildRespostaDoArquivo } from "@utils/faixa-de-bytes";

const MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(process.cwd(), "media");
if (!existsSync(MEDIA_ROOT)) {
  try {
    mkdirSync(MEDIA_ROOT, { recursive: true });
  } catch {
    // best effort; saveAsset will surface a real error if the dir is unusable
  }
}

export type S3Config = {
  endpoint?: string;
  region?: string;
  bucket?: string;
  access_key?: string;
  secret_key?: string;
};

function isUsable(
  cfg: S3Config | null | undefined
): cfg is Required<Pick<S3Config, "endpoint" | "bucket" | "access_key" | "secret_key">> & S3Config {
  return Boolean(cfg && cfg.endpoint && cfg.bucket && cfg.access_key && cfg.secret_key);
}

// Cache the resolved config/client for a short window so we don't read the
// Instance row on every upload/serve, but still pick up settings changes quickly.
const TTL_MS = 30_000;
let cache: { at: number; client: any | null } = { at: 0, client: null };

async function getClient(): Promise<any | null> {
  const now = Date.now();
  if (now - cache.at < TTL_MS) return cache.client;
  let client: any | null = null;
  try {
    const instance = await prisma.instance.findFirst({ select: { configurations: true } });
    const cfg = (instance?.configurations as any)?.s3 as S3Config | undefined;
    if (isUsable(cfg)) {
      // Bun.S3Client is provided by the Bun runtime (untyped in plain tsc).
      client = new (Bun as any).S3Client({
        accessKeyId: cfg.access_key,
        secretAccessKey: cfg.secret_key,
        region: cfg.region || "auto",
        endpoint: cfg.endpoint,
        bucket: cfg.bucket,
      });
    }
  } catch (e) {
    console.error("[storage] failed to build S3 client, using local disk:", e);
    client = null;
  }
  cache = { at: now, client };
  return client;
}

/** Force the next operation to re-read the storage config (call after settings change). */
export function invalidateStorageCache() {
  cache = { at: 0, client: null };
}

function localPath(key: string) {
  return path.join(MEDIA_ROOT, key);
}

/** O arquivo no disco, sem ler o conteúdo: a resposta lê só o pedaço pedido. */
function openLocal(key: string): FonteDoArquivo | null {
  const fp = localPath(key);
  if (!existsSync(fp)) return null;
  const arquivo = Bun.file(fp);
  return { size: arquivo.size, type: null, slice: (inicio, fim) => arquivo.slice(inicio, fim) };
}

export async function saveAsset(key: string, file: Blob): Promise<void> {
  const client = await getClient();
  if (client) {
    await client.write(key, file);
    return;
  }
  const fp = localPath(key);
  await mkdir(path.dirname(fp), { recursive: true });
  await writeFile(fp, Buffer.from(await file.arrayBuffer()));
}

type FonteDoArquivo = { size: number; type: string | null; slice: (inicio?: number, fim?: number) => Blob };

/** O arquivo no S3, quando existe lá. O tamanho vem do `stat`, sem baixar nada. */
async function openS3(client: any, key: string): Promise<FonteDoArquivo | null> {
  try {
    const arquivo = client.file(key);
    if (!(await arquivo.exists())) return null;
    const { size, type } = await arquivo.stat();
    return { size, type: type ?? null, slice: (inicio, fim) => arquivo.slice(inicio, fim) };
  } catch (e) {
    console.error("[storage] S3 read failed, falling back to local:", e);
    return null;
  }
}

/**
 * Serve o arquivo, inteiro ou no pedaço pedido em `range` (cabeçalho `Range`
 * do pedido): é o que deixa o player avançar o vídeo. Ver @utils/faixa-de-bytes.
 */
export async function serveAsset(
  key: string,
  mimeType?: string | null,
  range?: string | null
): Promise<Response | null> {
  const client = await getClient();
  // Arquivos enviados antes de ligar o S3 continuam no disco.
  const fonte = (client ? await openS3(client, key) : null) ?? openLocal(key);
  if (!fonte) return null;
  return buildRespostaDoArquivo(fonte, { mimeType: mimeType ?? fonte.type ?? "application/octet-stream", range });
}

/**
 * Exclusão definitiva: apaga no S3 (quando ligado) E no disco, porque o
 * arquivo pode ter sido gravado antes de o S3 ser configurado. Não reclama do
 * que já não existe.
 */
export async function deleteAsset(key: string): Promise<void> {
  const client = await getClient();
  if (client) await client.delete(key).catch((e: unknown) => console.error("[storage] S3 delete failed:", e));
  await rm(localPath(key), { force: true });
}

export async function copyAsset(srcKey: string, destKey: string): Promise<void> {
  const client = await getClient();
  if (client) {
    try {
      const src = client.file(srcKey);
      if (await src.exists()) {
        await client.write(destKey, await src.arrayBuffer());
        return;
      }
    } catch (e) {
      console.error("[storage] S3 copy failed, trying local:", e);
    }
  }
  // local copy (also the path when the source predates S3)
  const srcPath = localPath(srcKey);
  if (existsSync(srcPath)) {
    const buf = await readFile(srcPath);
    if (client) {
      await client.write(destKey, buf);
    } else {
      const dp = localPath(destKey);
      await mkdir(path.dirname(dp), { recursive: true });
      await writeFile(dp, buf);
    }
  }
}
