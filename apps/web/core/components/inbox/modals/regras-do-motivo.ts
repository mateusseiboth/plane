/**
 * O motivo obrigatório das decisões sobre a solicitação (recusar, não atendido,
 * reabrir), sem React. O motivo sai do editor de texto rico em HTML; o mínimo
 * conta só o texto visível, como o servidor
 * (`modules/solicitacao/motivo-escrito.rules.ts`), que devolve o erro no campo
 * `motivo_html`; a tela mostra lá.
 */

export const MINIMO_DO_MOTIVO = 10;

type RespostaDoServidor = { detail?: string; errors?: { path: string; message: string }[] } | undefined;

export type RegrasDoMotivo = {
  /** O que falta no motivo (HTML do editor), ou `undefined` quando ele já serve. */
  findPendencia: (motivoHtml: string) => string | undefined;
  /** A mensagem que a tela põe no editor quando o servidor recusa. */
  readErro: (erro: RespostaDoServidor) => string;
};

const ENTIDADES: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"' };

/** O texto visível do HTML do editor: sem marcação e com os espaços juntados. */
export const readTextoDoHtml = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;/g, (entidade) => ENTIDADES[entidade])
    .replace(/\s+/g, " ")
    .trim();

const CAMPOS_DO_MOTIVO = new Set(["motivo_html", "motivo"]);

export const createRegrasDoMotivo = (mensagens: { semMotivo: string; falha: string }): RegrasDoMotivo => ({
  findPendencia: (motivoHtml) =>
    readTextoDoHtml(motivoHtml).length < MINIMO_DO_MOTIVO ? mensagens.semMotivo : undefined,
  readErro: (erro) =>
    erro?.errors?.find((e) => CAMPOS_DO_MOTIVO.has(e.path))?.message ?? erro?.detail ?? mensagens.falha,
});

export const REGRAS_DA_RECUSA = createRegrasDoMotivo({
  semMotivo: `Escreva o motivo da recusa com pelo menos ${MINIMO_DO_MOTIVO} caracteres.`,
  falha: "Não foi possível recusar. Tente de novo.",
});

export const REGRAS_DO_NAO_ATENDIDO = createRegrasDoMotivo({
  semMotivo: `Escreva o que faltou com pelo menos ${MINIMO_DO_MOTIVO} caracteres.`,
  falha: "Não foi possível devolver para a triagem. Tente de novo.",
});

export const REGRAS_DA_REABERTURA = createRegrasDoMotivo({
  semMotivo: `Escreva por que reabrir com pelo menos ${MINIMO_DO_MOTIVO} caracteres.`,
  falha: "Não foi possível reabrir. Tente de novo.",
});
