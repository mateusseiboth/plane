/**
 * A solicitação volta para a triagem da Qualidade, com o motivo:
 *
 *  - "Não atendido": o atendimento diz que o cliente não foi atendido depois
 *    que a Qualidade concluiu o chamado;
 *  - "Reabrir": o cliente não aceitou a recusa (23/11/2026).
 *
 * Nos dois, o chamado volta para a Triagem e a solicitação para Pendente, o
 * motivo vira comentário e a Qualidade é avisada no sino. O chamado volta com
 * prioridade alta e marcado como devolvido (`devolvidoEm`): vem primeiro na
 * lista, com contorno e etiqueta, até a Qualidade decidir de novo. Regras em
 * `atendimento-da-solicitacao.rules.ts` e `reabertura-da-solicitacao.rules.ts`.
 */
import prisma from "@db";
import { STATUS_PENDENTE, buildComentarioDoNaoAtendido } from "@modules/solicitacao/atendimento-da-solicitacao.rules";
import type { MotivoEscrito } from "@modules/solicitacao/motivo-escrito.rules";
import { buildComentarioDaReabertura } from "@modules/solicitacao/reabertura-da-solicitacao.rules";
import { buildMudancaDeEtapa, diffChange, recordActivities, type ActivityChange } from "@utils/activity";
import { readPrioridadeDoDevolvido } from "@modules/solicitacao/devolucao-a-triagem.rules";
import { markChamadoNaoLido } from "@utils/chamado-nao-lido";
import { findTriageState } from "@utils/intake";
import { notifyQualidadeDoRetorno, type RetornoATriagem } from "@utils/notifications";
import { publishRealtime } from "@utils/realtime";

/** O comentário que cada retorno deixa no chamado. */
const COMENTARIO_DO_RETORNO: Record<RetornoATriagem, (motivo: MotivoEscrito) => MotivoEscrito> = {
  nao_atendido: buildComentarioDoNaoAtendido,
  reaberta: buildComentarioDaReabertura,
};

type Retorno = {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  motivo: MotivoEscrito;
  retorno: RetornoATriagem;
};

export async function saveRetornoATriagem(pedido: Retorno): Promise<void> {
  const { workspaceId, projectId, issueId, actorId, motivo, retorno } = pedido;
  const antes = await prisma.issue.findUniqueOrThrow({
    where: { id: issueId },
    include: { state: { select: { group: true, name: true } } },
  });
  const triagem = await findTriageState(projectId);
  if (!triagem) throw new Error("Sistema sem etapa de triagem.");
  const comentario = COMENTARIO_DO_RETORNO[retorno](motivo);
  const prioridade = readPrioridadeDoDevolvido(antes.priority);

  await prisma.$transaction([
    prisma.issue.update({
      where: { id: issueId },
      data: {
        stateId: triagem.id,
        completedAt: null,
        updatedById: actorId,
        priority: prioridade,
        devolvidoEm: new Date(),
      },
    }),
    // Volta a contar como resolvida não vista quando concluir de novo.
    prisma.intakeIssue.updateMany({
      where: { issueId, deletedAt: null },
      data: { status: STATUS_PENDENTE, vistoPeloSolicitanteEm: null },
    }),
    prisma.issueComment.create({
      data: {
        issueId,
        projectId,
        workspaceId,
        actorId,
        createdById: actorId,
        commentHtml: comentario.html,
        commentStripped: comentario.texto,
        access: "INTERNAL",
      },
    }),
  ]);

  const mudancas = [
    await buildMudancaDeEtapa(antes, triagem.id),
    diffChange("priority", antes.priority, prioridade, "updated the priority"),
  ].filter((mudanca): mudanca is ActivityChange => mudanca !== null);
  if (mudancas.length) await recordActivities({ issueId, workspaceId, projectId, actorId }, mudancas);
  await markChamadoNaoLido({ issueId, actorId });
  await notifyQualidadeDoRetorno({
    workspaceId,
    projectId,
    issueId,
    actorId,
    issueName: antes.name,
    motivo: motivo.texto,
    retorno,
  });

  publishRealtime(workspaceId, {
    entity: "intake",
    action: "update",
    project_id: projectId,
    id: issueId,
    issue_id: issueId,
    actor: actorId,
  });
  publishRealtime(workspaceId, {
    entity: "issue",
    action: "update",
    project_id: projectId,
    id: issueId,
    actor: actorId,
  });
}
