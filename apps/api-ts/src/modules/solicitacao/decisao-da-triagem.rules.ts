/**
 * Quem decide a solicitação (aceitar, recusar, adiar, duplicar), sem banco:
 * quem tria (`intake.review`) sempre; o pedido urgente também aceita
 * `intake.review_urgent`, a ação que a faixa de urgentes usa.
 */
import { EProjectAction } from "@utils/permissions";

const PRIORIDADE_URGENTE = "urgent";

const ACOES_DE_QUEM_TRIA: EProjectAction[] = [EProjectAction.INTAKE_REVIEW];

const ACOES_DO_URGENTE: EProjectAction[] = [...ACOES_DE_QUEM_TRIA, EProjectAction.INTAKE_REVIEW_URGENT];

/** Basta uma das ações devolvidas para decidir o pedido com esta prioridade. */
export const readAcoesQueDecidemATriagem = (prioridade: string | null | undefined): EProjectAction[] =>
  prioridade === PRIORIDADE_URGENTE ? ACOES_DO_URGENTE : ACOES_DE_QUEM_TRIA;
