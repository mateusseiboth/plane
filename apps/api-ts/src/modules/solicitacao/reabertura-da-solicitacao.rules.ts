/**
 * Reabrir a solicitação recusada (23/11/2026): o cliente não aceitou a recusa
 * e o atendimento devolve o pedido para a triagem, com o motivo. Regras puras;
 * quem aplica é `retorno-a-triagem.service.ts`. Reabre quem diz se a
 * solicitação foi atendida (`isQuemConfirmaAtendimento`): quem abriu, o
 * Atendimento todo ou quem tria.
 */
import {
  buildComentarioComMotivo,
  MINIMO_DO_MOTIVO,
  readMotivoEscrito,
  type MotivoEscrito,
} from "@modules/solicitacao/motivo-escrito.rules";

const STATUS_RECUSADA = -1;

export const MENSAGEM_SEM_PERMISSAO = "Sua função não permite reabrir a solicitação.";
export const MENSAGEM_NAO_RECUSADA = "Só a solicitação recusada pode ser reaberta.";
export const MENSAGEM_SEM_MOTIVO = `Escreva por que reabrir com pelo menos ${MINIMO_DO_MOTIVO} caracteres.`;

export const isRecusada = (status: number): boolean => status === STATUS_RECUSADA;

/** O motivo da reabertura (texto rico ou puro); curto demais volta para o campo que veio. */
export const readMotivoDaReabertura = (corpo: { motivo?: unknown; motivo_html?: unknown }): MotivoEscrito =>
  readMotivoEscrito(corpo, MENSAGEM_SEM_MOTIVO);

/** O comentário que fica no chamado: a Qualidade lê por que o pedido voltou. */
export const buildComentarioDaReabertura = (motivo: MotivoEscrito): MotivoEscrito =>
  buildComentarioComMotivo("Solicitação reaberta: voltou para a triagem.", motivo);
