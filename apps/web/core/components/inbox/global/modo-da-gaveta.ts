/**
 * A solicitação abre numa gaveta à direita da lista global, sem sair da tela
 * (23/11/2026); antes o clique levava para a triagem do sistema. A gaveta
 * alterna para tela cheia e volta.
 */
export type ModoDaGaveta = "lateral" | "tela-cheia";

const PROXIMO_MODO: Record<ModoDaGaveta, ModoDaGaveta> = { lateral: "tela-cheia", "tela-cheia": "lateral" };

export const CLASSE_DO_MODO: Record<ModoDaGaveta, string> = {
  lateral: "w-full md:w-[55%]",
  "tela-cheia": "w-full",
};

export const readProximoModo = (modo: ModoDaGaveta): ModoDaGaveta => PROXIMO_MODO[modo];

export type SolicitacaoAberta = { projectId: string; issueId: string };

type LinhaDaLista = { project: { id: string } | null; issue: { id: string } | null };

/** O que a gaveta abre a partir da linha clicada; linha incompleta não abre. */
export const buildSolicitacaoAberta = (linha: LinhaDaLista): SolicitacaoAberta | null =>
  linha.project && linha.issue ? { projectId: linha.project.id, issueId: linha.issue.id } : null;
