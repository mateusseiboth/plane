/**
 * Entrega de arquivo em pedaços (`Range: bytes=...`, RFC 9110).
 *
 * Sem isso o servidor mandava o arquivo inteiro a cada pedido: o player não
 * conseguia avançar o vídeo para outro ponto e o Safari se recusava a tocar
 * (ele exige a resposta 206). Uma faixa só por pedido; pedidos com várias
 * faixas recebem o arquivo inteiro, o que a norma permite.
 */

export type Faixa = { inicio: number; fim: number };

/** O pedido de faixa pode ser atendido (`Faixa`), não pode (`"fora"`) ou não existe (`null`). */
export type FaixaPedida = Faixa | "fora" | null;

type Fonte = { size: number; slice: (inicio?: number, fim?: number) => Blob };

const UMA_FAIXA = /^bytes=(\d*)-(\d*)$/;

type Leitor = (a: number, b: number, tamanho: number) => FaixaPedida;

const toFaixa = (inicio: number, fim: number, tamanho: number): FaixaPedida =>
  inicio > fim || inicio >= tamanho ? "fora" : { inicio, fim: Math.min(fim, tamanho - 1) };

/** Por forma: `a-b`, `a-` (até o fim) e `-n` (os últimos n bytes). */
const LEITOR_POR_FORMA: Record<string, Leitor> = {
  completa: (a, b, tamanho) => toFaixa(a, b, tamanho),
  aberta: (a, _b, tamanho) => toFaixa(a, tamanho - 1, tamanho),
  sufixo: (_a, b, tamanho) => (b === 0 ? "fora" : toFaixa(Math.max(tamanho - b, 0), tamanho - 1, tamanho)),
};

const readForma = (a: string, b: string): string | null => {
  if (a && b) return "completa";
  if (a) return "aberta";
  return b ? "sufixo" : null;
};

export function parseFaixa(cabecalho: string | null | undefined, tamanho: number): FaixaPedida {
  const partes = UMA_FAIXA.exec((cabecalho ?? "").trim());
  if (!partes) return null;
  const forma = readForma(partes[1]!, partes[2]!);
  if (!forma) return null;
  return LEITOR_POR_FORMA[forma]!(Number(partes[1]), Number(partes[2]), tamanho);
}

/**
 * O pedido que conta como acesso ao arquivo (auditoria LGPD): o inteiro ou o
 * que começa do primeiro byte. Os demais são o player buscando o resto.
 */
export const isInicioDoArquivo = (cabecalho: string | null | undefined): boolean =>
  !cabecalho || cabecalho.trim().startsWith("bytes=0-");

const CACHE = "public, max-age=31536000";

/**
 * Teto de cada pedaço. O pedaço é lido em memória (o corpo de `S3File.slice`
 * servido pelo Bun ignora o fim e mandava o resto do arquivo), então ele tem
 * tamanho limitado; o player pede o próximo sozinho, como a norma permite.
 */
export const FAIXA_MAXIMA = 8 * 1024 * 1024;

const limitFaixa = (faixa: Faixa, faixaMaxima: number): Faixa => ({
  inicio: faixa.inicio,
  fim: Math.min(faixa.fim, faixa.inicio + faixaMaxima - 1),
});

type OpcoesDaResposta = { mimeType: string; range: string | null | undefined; faixaMaxima?: number };

export async function buildRespostaDoArquivo(
  fonte: Fonte,
  { mimeType, range, faixaMaxima = FAIXA_MAXIMA }: OpcoesDaResposta
): Promise<Response> {
  const base = { "Content-Type": mimeType, "Cache-Control": CACHE, "Accept-Ranges": "bytes" };
  const pedida = parseFaixa(range, fonte.size);
  if (pedida === "fora")
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${fonte.size}` } });
  if (!pedida)
    return new Response(fonte.slice(), { status: 200, headers: { ...base, "Content-Length": String(fonte.size) } });
  const faixa = limitFaixa(pedida, faixaMaxima);
  const pedaco = await fonte.slice(faixa.inicio, faixa.fim + 1).arrayBuffer();
  return new Response(pedaco, {
    status: 206,
    headers: {
      ...base,
      "Content-Range": `bytes ${faixa.inicio}-${faixa.fim}/${fonte.size}`,
      "Content-Length": String(pedaco.byteLength),
    },
  });
}
