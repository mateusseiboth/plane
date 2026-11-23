import { sortBy } from "lodash-es";

/**
 * O quadro de "Todos os chamados" por etapa (`state_detail.name`, 23/11/2026).
 *
 * Por grupo de estado, Em Análise, Em Desenvolvimento e Em Teste se misturavam
 * em "Em andamento", e a Triagem não tinha coluna. Cada sistema tem o seu id
 * para a mesma etapa, então a coluna é o NOME (o backend agrupa por
 * `state__name`). Arrastar grava o estado de mesmo nome no sistema do chamado.
 */

type EstadoDaEtapa = { id: string; name: string; group: string; sequence: number; project_id: string };

export type EtapaDoQuadro<E extends EstadoDaEtapa = EstadoDaEtapa> = { nome: string; estado: E };

/** Uma coluna por nome, na ordem das etapas (menor `sequence`): a Triagem vem primeiro. */
export const buildEtapasDoQuadro = <E extends EstadoDaEtapa>(estados: E[]): EtapaDoQuadro<E>[] => {
  const porNome = new Map<string, E>();
  for (const estado of sortBy(estados, (item) => item.sequence)) {
    if (!porNome.has(estado.name)) porNome.set(estado.name, estado);
  }
  return [...porNome.entries()].map(([nome, estado]) => ({ nome, estado }));
};

/** O estado de mesmo nome no sistema do chamado: é ele que o arrastar grava. */
export const findEstadoDaEtapa = (estados: EstadoDaEtapa[], projectId: string, nome: string): string | undefined =>
  estados.find((estado) => estado.project_id === projectId && estado.name === nome)?.id;

/** As etapas que o filtro de estado deixa passar, pelo nome; sem filtro, todas. */
export const readEtapasPermitidas = (
  idsDoFiltro: string[] | undefined,
  readNome: (id: string) => string | undefined
): string[] | undefined => {
  if (!idsDoFiltro?.length) return undefined;
  return [...new Set(idsDoFiltro.map(readNome).filter((nome): nome is string => !!nome))];
};

/** As colunas do quadro por grupo de estado: a Triagem também, primeiro. */
export const readChavesDosGruposDoQuadro = <G extends string>(grupos: G[]): (G | "triage")[] => ["triage", ...grupos];
