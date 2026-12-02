/**
 * Largura do vídeo no bloco de anexo. A altura acompanha a proporção do
 * próprio vídeo: só a largura é guardada (atributo `width` do anexo).
 */
export const LARGURA_DO_VIDEO = { MINIMA: 200, PADRAO: 480 } as const;

/** Largura arrastada, dentro do mínimo e da largura disponível no editor. */
export const clampLarguraDoVideo = (largura: number, larguraDoEditor: number): number =>
  Math.round(Math.min(Math.max(largura, LARGURA_DO_VIDEO.MINIMA), Math.max(larguraDoEditor, LARGURA_DO_VIDEO.MINIMA)));

export const parseLarguraDoVideo = (valor: string | null): number | null => {
  const numero = Number(valor);
  return valor && Number.isFinite(numero) && numero > 0 ? numero : null;
};
