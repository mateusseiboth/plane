/**
 * A solicitação como a triagem lê: o GET por id e a listagem do sistema saem
 * daqui. A solicitação e o chamado são o mesmo registro, então os responsáveis
 * e as etiquetas são os do chamado: sem eles a tela abria a solicitação vazia
 * enquanto o chamado já estava atribuído (23/11/2026).
 */
import type { Prisma } from "@prisma/client";
import { formatNumeroDoChamado } from "@utils/numero-do-chamado";
import { isDevolvido } from "@modules/solicitacao/devolucao-a-triagem.rules";

export const INCLUDE_DO_CHAMADO_DA_SOLICITACAO = {
  state: { select: { id: true, group: true } },
  entity: { select: { id: true, name: true } },
  assignees: { where: { deletedAt: null }, select: { assigneeId: true } },
  labels: { where: { deletedAt: null }, select: { labelId: true } },
} satisfies Prisma.IssueInclude;

/** O devolvido à Qualidade vem primeiro; depois, a mais nova. */
export const ORDEM_DA_TRIAGEM = [
  { issue: { devolvidoEm: { sort: "desc", nulls: "last" } } },
  { createdAt: "desc" },
] satisfies Prisma.IntakeIssueOrderByWithRelationInput[];

export type ChamadoDaSolicitacao = Prisma.IssueGetPayload<{ include: typeof INCLUDE_DO_CHAMADO_DA_SOLICITACAO }>;

type IntakeDaSolicitacao = {
  snoozeTill: Date | null;
  duplicateOf: string | null;
  source: string | null;
} | null;

const serializeChamado = (issue: ChamadoDaSolicitacao) => ({
  id: issue.id,
  name: issue.name,
  state_id: issue.stateId,
  priority: issue.priority,
  project_id: issue.projectId,
  workspace_id: issue.workspaceId,
  sequence_id: issue.sequenceId,
  ticket_number: formatNumeroDoChamado(issue),
  description_html: issue.descriptionHtml ?? "<p></p>",
  // A triagem mostra (e corrige) de que entidade é o pedido.
  entity_id: issue.entityId,
  entity: issue.entity ? { id: issue.entity.id, name: issue.entity.name } : null,
  assignee_ids: issue.assignees.map((a) => a.assigneeId),
  label_ids: issue.labels.map((l) => l.labelId),
  is_devolvido: isDevolvido({ devolvidoEm: issue.devolvidoEm, grupoDaEtapa: issue.state?.group }),
  created_at: issue.createdAt?.toISOString(),
  updated_at: issue.updatedAt?.toISOString(),
});

/** A solicitação no formato do `TInboxIssue` da tela; `status` vem decidido por quem chama. */
export const serializeSolicitacao = (issue: ChamadoDaSolicitacao, intake: IntakeDaSolicitacao, status: number) => ({
  id: issue.id,
  status,
  snoozed_till: intake?.snoozeTill ?? null,
  duplicate_to: intake?.duplicateOf ?? undefined,
  source: intake?.source ?? "IN_APP",
  created_by: issue.createdById,
  issue: serializeChamado(issue),
});
