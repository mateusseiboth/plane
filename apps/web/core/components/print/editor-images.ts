/**
 * O editor grava a imagem como `<image-component src="<id do asset>">`, uma tag
 * própria que o navegador não desenha e o sanitizador da impressão descarta.
 * Aqui ela vira um `<img>` comum com a URL do asset, antes de sanitizar.
 */

const IMAGE_COMPONENT = /<image-component\b([^>]*?)\/?>(?:\s*<\/image-component>)?/gi;
const ATTRIBUTE = /([\w-]+)\s*=\s*"([^"]*)"/g;
const ABSOLUTE_SRC = /^(https?:|data:|\/)/i;

const readAttributes = (raw: string) =>
  Object.fromEntries(Array.from(raw.matchAll(ATTRIBUTE), ([, nome, valor]) => [nome.toLowerCase(), valor]));

const parseWidth = (width?: string) => Number.parseInt(width ?? "", 10) || undefined;

const buildImg = (src: string, width?: number) => `<img src="${src}"${width ? ` width="${width}"` : ""} alt="">`;

export const resolveEditorImages = (html: string, resolveSrc: (assetId: string) => string | undefined) =>
  html.replace(IMAGE_COMPONENT, (_tag, raw: string) => {
    const { src = "", width } = readAttributes(raw);
    if (!src) return "";
    const url = ABSOLUTE_SRC.test(src) ? src : resolveSrc(src);
    if (!url) return "";
    return buildImg(url, parseWidth(width));
  });
