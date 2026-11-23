/**
 * Solicitação devolvida à Qualidade (reaberta ou "Não atendido", 23/11/2026).
 * Regras puras; quem aplica é `retorno-a-triagem.service.ts`.
 */
const URGENTE = "urgent";
const ALTA = "high";
const GRUPO_DA_TRIAGEM = "triage";

/** Volta com prioridade alta; urgente continua urgente. */
export const readPrioridadeDoDevolvido = (prioridade: string | null): string =>
  prioridade === URGENTE ? URGENTE : ALTA;

/** Devolvido só enquanto espera a triagem: saiu dela, a Qualidade já tratou. */
export const isDevolvido = ({
  devolvidoEm,
  grupoDaEtapa,
}: {
  devolvidoEm: Date | null;
  grupoDaEtapa?: string | null;
}) => !!devolvidoEm && grupoDaEtapa === GRUPO_DA_TRIAGEM;
