/**
 * Quem diz se o cliente foi atendido, depois que a Qualidade concluiu o chamado
 * (testes da nova intranet 3, 19/11/2026): Atendido fecha a solicitação; Não
 * atendido, com motivo, devolve o chamado para a triagem. Regras puras, sem
 * banco; quem aplica é `nao-atendido.service.ts` e o PATCH da triagem.
 */
import {
  buildComentarioComMotivo,
  MINIMO_DO_MOTIVO,
  readMotivoEscrito,
  type MotivoEscrito,
} from "@modules/solicitacao/motivo-escrito.rules";
import { EProjectAction, roleCan, type EffectiveRole } from "@utils/permissions";

export const STATUS_ACEITA = 1;
export const STATUS_PENDENTE = -2;

/** Quem abriu, quem abre solicitações (o Atendimento todo) ou quem tria. */
export const isQuemConfirmaAtendimento = ({ isQuemAbriu, role }: { isQuemAbriu: boolean; role: EffectiveRole }) =>
  isQuemAbriu || roleCan(role, EProjectAction.INTAKE_CREATE) || roleCan(role, EProjectAction.INTAKE_REVIEW);

export const MENSAGEM_SEM_PERMISSAO = "Sua função não permite dizer se a solicitação foi atendida.";
export const MENSAGEM_NAO_CONCLUIDO = "O chamado precisa estar Concluído antes de dizer se foi atendido.";

/** Só a solicitação aceita cujo chamado foi concluído espera a confirmação. */
export const isAguardandoConfirmacao = ({ status, grupoDaEtapa }: { status: number; grupoDaEtapa: string | null }) =>
  status === STATUS_ACEITA && grupoDaEtapa === "completed";

export const MENSAGEM_SEM_MOTIVO = `Escreva o que faltou com pelo menos ${MINIMO_DO_MOTIVO} caracteres.`;

/** O motivo do Não atendido (texto rico ou puro); curto demais volta para o campo que veio. */
export const readMotivoDoNaoAtendido = (corpo: { motivo?: unknown; motivo_html?: unknown }): MotivoEscrito =>
  readMotivoEscrito(corpo, MENSAGEM_SEM_MOTIVO);

/** O comentário que fica no chamado: a Qualidade lê o que faltou ao reabrir a triagem. */
export const buildComentarioDoNaoAtendido = (motivo: MotivoEscrito): MotivoEscrito =>
  buildComentarioComMotivo("Não atendido: voltou para a triagem.", motivo);
