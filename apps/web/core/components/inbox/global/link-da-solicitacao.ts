import type { SolicitacaoAberta } from "@/components/inbox/global/modo-da-gaveta";

/**
 * O endereço de uma solicitação, um só para todas as telas: a Triagem global com
 * a gaveta aberta. A triagem do sistema não serve de destino: a lista dela é por
 * aba e não traz a solicitação "No atendimento" (portal e ouvidoria), e o item
 * fora da lista era trocado pelo primeiro.
 */
export const buildLinkDaTriagemGlobal = (workspaceSlug: string): string => `/${workspaceSlug}/global-intake/`;

export const buildLinkDaSolicitacao = (workspaceSlug: string, { projectId, issueId }: SolicitacaoAberta): string =>
  `${buildLinkDaTriagemGlobal(workspaceSlug)}?projectId=${projectId}&inboxIssueId=${issueId}`;

/** A solicitação que o link manda abrir; só com o sistema, o link é o da triagem dele. */
export const readSolicitacaoDoLink = (parametros: Pick<URLSearchParams, "get">): SolicitacaoAberta | null => {
  const projectId = parametros.get("projectId");
  const issueId = parametros.get("inboxIssueId");
  return projectId && issueId ? { projectId, issueId } : null;
};
