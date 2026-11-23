/**
 * Quem aceita, recusa ou marca como duplicada uma solicitação da triagem.
 *
 * A resposta vem da matriz de ações (`intake.review`, ou `intake.review_urgent`
 * no pedido urgente), a mesma que o servidor confere no PATCH da solicitação: a
 * tela não decide por nível de papel.
 */

import { isPrioridadeUrgente } from "@/helpers/prioridade.helper";

/** Pendente (-2) e adiada (0) ainda esperam triagem. */
export const STATUS_QUE_AGUARDAM_TRIAGEM = [-2, 0] as const;

export const ACAO_DE_TRIAGEM = "intake.review";

/** Aceitar ou recusar o pedido urgente, mesmo sem triar os demais (a faixa de urgentes leva até ele). */
export const ACAO_DE_TRIAGEM_DO_URGENTE = "intake.review_urgent";

type Pergunta = { can: (acao: string) => boolean; status: number | undefined; priority?: string | null };

const isAguardandoTriagem = (status: number | undefined) =>
  status !== undefined && (STATUS_QUE_AGUARDAM_TRIAGEM as readonly number[]).includes(status);

const canDecidir = ({ can, priority }: Pergunta) =>
  can(ACAO_DE_TRIAGEM) || (isPrioridadeUrgente(priority) && can(ACAO_DE_TRIAGEM_DO_URGENTE));

export const isTriagemPermitida = (pergunta: Pergunta): boolean =>
  isAguardandoTriagem(pergunta.status) && canDecidir(pergunta);
