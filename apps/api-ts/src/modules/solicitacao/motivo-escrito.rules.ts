/**
 * O motivo das decisões sobre a solicitação (recusar, não atendido, reabrir),
 * sem banco. A tela manda o que foi escrito no editor de texto rico em
 * `motivo_html`; o HTML passa pela lista de permissão do portal, porque vira
 * comentário e chega a quem abriu. O `motivo` em texto puro continua valendo
 * para quem já chamava a API assim. O erro volta para o campo que veio.
 */
import { escapeHtml } from "@utils/email-template";
import { createFieldError } from "@utils/field-error";
import { limparTextoDoCliente, textoSemMarcacao } from "@modules/portal/texto-rico";

export const MINIMO_DO_MOTIVO = 10;

export type MotivoEscrito = { html: string; texto: string };

type CorpoComMotivo = { motivo?: unknown; motivo_html?: unknown };

const requireMinimo = (motivo: MotivoEscrito, campo: string, mensagem: string): MotivoEscrito => {
  if (motivo.texto.length < MINIMO_DO_MOTIVO) throw createFieldError(campo, mensagem);
  return motivo;
};

const readDoEditor = (bruto: unknown): MotivoEscrito => {
  const html = limparTextoDoCliente(bruto);
  return { html, texto: textoSemMarcacao(html) };
};

const readDeTextoPuro = (bruto: unknown): MotivoEscrito => {
  const texto = typeof bruto === "string" ? bruto.trim() : "";
  return { html: `<p>${escapeHtml(texto).replace(/\n/g, "<br />")}</p>`, texto };
};

/** O motivo pronto para virar comentário; curto demais volta para o campo que veio. */
export const readMotivoEscrito = (corpo: CorpoComMotivo, mensagemSemMotivo: string): MotivoEscrito =>
  corpo.motivo_html === undefined
    ? requireMinimo(readDeTextoPuro(corpo.motivo), "motivo", mensagemSemMotivo)
    : requireMinimo(readDoEditor(corpo.motivo_html), "motivo_html", mensagemSemMotivo);

/** O comentário da decisão: o título em negrito e, abaixo, o motivo como foi escrito. */
export const buildComentarioComMotivo = (titulo: string, motivo: MotivoEscrito): MotivoEscrito => ({
  html: `<p><strong>${titulo}</strong></p>${motivo.html}`,
  texto: `${titulo} ${motivo.texto}`,
});
