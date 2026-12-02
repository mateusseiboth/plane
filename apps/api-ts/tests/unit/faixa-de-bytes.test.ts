/**
 * Entrega do arquivo em pedaços (`Range: bytes=...`): é o que deixa o player
 * avançar o vídeo e o Safari tocar. Sem banco: a fonte é um Blob.
 */
import { describe, expect, it } from "bun:test";
import { buildRespostaDoArquivo, isInicioDoArquivo, parseFaixa } from "@utils/faixa-de-bytes";

const TAMANHO = 1000;

describe("parseFaixa", () => {
  it("sem cabeçalho, ou num formato que não é de bytes, entrega o arquivo inteiro", () => {
    expect(parseFaixa(null, TAMANHO)).toBeNull();
    expect(parseFaixa("items=0-1", TAMANHO)).toBeNull();
    expect(parseFaixa("bytes=0-1,5-6", TAMANHO)).toBeNull();
  });

  it("lê início e fim, início aberto e sufixo", () => {
    expect(parseFaixa("bytes=0-99", TAMANHO)).toEqual({ inicio: 0, fim: 99 });
    expect(parseFaixa("bytes=500-", TAMANHO)).toEqual({ inicio: 500, fim: 999 });
    expect(parseFaixa("bytes=-200", TAMANHO)).toEqual({ inicio: 800, fim: 999 });
  });

  it("fim além do arquivo é cortado no último byte", () => {
    expect(parseFaixa("bytes=900-5000", TAMANHO)).toEqual({ inicio: 900, fim: 999 });
  });

  it("faixa fora do arquivo ou invertida não pode ser atendida", () => {
    expect(parseFaixa("bytes=1000-", TAMANHO)).toBe("fora");
    expect(parseFaixa("bytes=5-2", TAMANHO)).toBe("fora");
    expect(parseFaixa("bytes=-0", TAMANHO)).toBe("fora");
  });
});

describe("buildRespostaDoArquivo", () => {
  const fonte = new Blob([new Uint8Array(TAMANHO).map((_, i) => i % 256)]);

  it("sem faixa: 200 com o arquivo todo e o aviso de que aceita pedaços", async () => {
    const r = await buildRespostaDoArquivo(fonte, { mimeType: "video/mp4", range: null });
    expect(r.status).toBe(200);
    expect(r.headers.get("accept-ranges")).toBe("bytes");
    expect(r.headers.get("content-length")).toBe(String(TAMANHO));
    expect(r.headers.get("content-type")).toBe("video/mp4");
    expect((await r.arrayBuffer()).byteLength).toBe(TAMANHO);
  });

  it("com faixa: 206 só com o pedaço pedido", async () => {
    const r = await buildRespostaDoArquivo(fonte, { mimeType: "video/mp4", range: "bytes=10-19" });
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe(`bytes 10-19/${TAMANHO}`);
    expect(r.headers.get("content-length")).toBe("10");
    expect([...new Uint8Array(await r.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it("faixa fora do arquivo: 416 dizendo o tamanho", async () => {
    const r = await buildRespostaDoArquivo(fonte, { mimeType: "video/mp4", range: "bytes=5000-" });
    expect(r.status).toBe(416);
    expect(r.headers.get("content-range")).toBe(`bytes */${TAMANHO}`);
  });

  it("faixa aberta num arquivo grande sai em pedaço limitado, e o player pede o resto", async () => {
    const r = await buildRespostaDoArquivo(fonte, { mimeType: "video/mp4", range: "bytes=100-", faixaMaxima: 50 });
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe(`bytes 100-149/${TAMANHO}`);
    expect((await r.arrayBuffer()).byteLength).toBe(50);
  });

  it("entrega só o pedaço mesmo quando o stream da fonte ignora o fim (S3 no Bun)", async () => {
    // Servido como corpo, o `S3File.slice(a, b)` vai até o fim do arquivo; o arrayBuffer corta certo.
    const fonteDoS3 = {
      size: TAMANHO,
      slice: (inicio?: number, fim?: number) =>
        Object.assign(fonte.slice(inicio), { arrayBuffer: () => fonte.slice(inicio, fim).arrayBuffer() }),
    };
    const r = await buildRespostaDoArquivo(fonteDoS3, { mimeType: "video/mp4", range: "bytes=20-29" });
    const reembalada = new Response(r.body, { status: r.status, headers: r.headers });
    expect((await reembalada.arrayBuffer()).byteLength).toBe(10);
  });
});

describe("isInicioDoArquivo", () => {
  it("o acesso conta uma vez: sem faixa ou com a faixa que começa no zero", () => {
    expect(isInicioDoArquivo(null)).toBe(true);
    expect(isInicioDoArquivo("bytes=0-")).toBe(true);
    expect(isInicioDoArquivo("bytes=0-1")).toBe(true);
    expect(isInicioDoArquivo("bytes=1024-")).toBe(false);
    expect(isInicioDoArquivo("bytes=-500")).toBe(false);
  });
});
