/**
 * A situação de uma solicitação como as Solicitações globais a mostram.
 *
 * Além dos status gravados (-2 pendente, -1 recusada, 0 adiada, 1 aceita,
 * 2 duplicada, 3 atendida), existe a situação "concluido": a solicitação cujo
 * chamado já terminou. É a etiqueta da linha (`readSituacao`).
 *
 * As abas (23/11/2026): concluir o chamado deixa a solicitação ACEITA, à espera
 * de o atendimento dizer se o cliente foi atendido (ver
 * `@utils/atendimento-da-solicitacao`). Enquanto espera, ela fica em "Pendente",
 * com a etiqueta Concluído; Atendido leva para "Concluído" (só a 3) e Não
 * atendido devolve para a triagem. "Aceito" (`status=1`) deixa de fora as de
 * chamado concluído. "Todos" não filtra.
 *
 * O filtro do `GET /:slug/global-intake-issues/` recebe `status` com valores
 * separados por vírgula: números de status, `concluido` e/ou `todos`.
 */

import type { Prisma } from "@prisma/client";

export const SITUACAO_CONCLUIDA = "concluido";
export const SITUACAO_TODAS = "todos";

const PENDENTE = -2;
const ACEITA = 1;
const ATENDIDA = 3;
const GRUPO_CONCLUIDO = "completed";

const CHAMADO_CONCLUIDO = { issue: { state: { group: GRUPO_CONCLUIDO } } } satisfies Prisma.IntakeIssueWhereInput;

/** Aceita de chamado concluído: espera o atendimento dizer se o cliente foi atendido. */
const ESPERA_O_ATENDIMENTO = { status: ACEITA, ...CHAMADO_CONCLUIDO } satisfies Prisma.IntakeIssueWhereInput;

/** Filtros que não são "o status é este número". */
const FILTRO_ESPECIAL: Record<string, Prisma.IntakeIssueWhereInput> = {
  [SITUACAO_CONCLUIDA]: { status: ATENDIDA },
  [String(PENDENTE)]: { OR: [{ status: PENDENTE }, ESPERA_O_ATENDIMENTO] },
  [String(ACEITA)]: { status: ACEITA, NOT: CHAMADO_CONCLUIDO },
};

const isStatusNumerico = (valor: string) => /^-?\d+$/.test(valor);

const buildFiltro = (valor: string): Prisma.IntakeIssueWhereInput | null =>
  FILTRO_ESPECIAL[valor] ?? (isStatusNumerico(valor) ? { status: Number(valor) } : null);

/** `where` do Prisma para os valores do filtro `status` (qualquer um deles serve). */
export function buildFiltroDaSituacao(valores: string[]): Prisma.IntakeIssueWhereInput {
  // Todos não filtra; `OR: [{}]` o Prisma lê como "nenhuma".
  if (valores.some((valor) => valor.trim() === SITUACAO_TODAS)) return {};
  return {
    OR: valores
      .map((valor) => buildFiltro(valor.trim()))
      .filter((filtro): filtro is Prisma.IntakeIssueWhereInput => filtro !== null),
  };
}

const isConcluida = (status: number, grupoDaEtapa: string | null) =>
  status === ATENDIDA || (status === ACEITA && grupoDaEtapa === GRUPO_CONCLUIDO);

/** A situação de uma solicitação: `concluido` ou o próprio status, em texto. */
export function readSituacao(status: number, grupoDaEtapa: string | null): string {
  return isConcluida(status, grupoDaEtapa) ? SITUACAO_CONCLUIDA : String(status);
}

/**
 * Solicitação resolvida que quem abriu ainda não viu: o número do menu
 * Solicitação/Triagem. Resolvida é a atendida ou a que espera o atendimento
 * (o chamado terminou), sem o visto de quem abriu (`vistoPeloSolicitanteEm`, gravado ao abrir a solicitação resolvida e
 * zerado quando ela volta a abrir, ver @utils/atendimento-da-solicitacao).
 */
export const FILTRO_RESOLVIDA_NAO_VISTA: Prisma.IntakeIssueWhereInput = {
  AND: [{ OR: [{ status: ATENDIDA }, ESPERA_O_ATENDIMENTO] }, { vistoPeloSolicitanteEm: null }],
};

type SolicitacaoParaOVisto = {
  status: number;
  grupoDaEtapa: string | null;
  vistoPeloSolicitanteEm: Date | null;
};

/** A mesma regra do filtro, para uma solicitação já carregada. */
export const isResolvidaNaoVista = ({ status, grupoDaEtapa, vistoPeloSolicitanteEm }: SolicitacaoParaOVisto) =>
  isConcluida(status, grupoDaEtapa) && !vistoPeloSolicitanteEm;

/** Já resolvida: só nela o visto de quem abriu faz sentido. */
export const isResolvida = (status: number, grupoDaEtapa: string | null) => isConcluida(status, grupoDaEtapa);
