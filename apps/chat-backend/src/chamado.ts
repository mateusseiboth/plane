/**
 * Vínculo entre a conversa e o chamado aberto a partir dela.
 *
 * O chamado nasce no api-ts (`POST .../inbox-issues/from-chat/`), que grava
 * `external_source = "chat"` e `external_id = <id da sessão>` no próprio
 * chamado. Aqui a sessão só guarda o atalho (id, sistema e código SIA-42) para
 * a lista, a conversa e a impressão, e só aceita chamado que aponte para ela:
 * sem essa conferência qualquer atendente penduraria qualquer chamado em
 * qualquer conversa.
 */

import prisma from "@db";
import { CAUSA_DO_FIM } from "@/ciclo-de-vida/abandono";
import { closeAtendimento } from "@/ciclo-de-vida/encerrar";
import { persistAndBroadcast } from "@/messages";
import { sendToWorkspace } from "@/ws/hub";

type Chamado = { id: string; projectId: string; label: string };

async function findChamadoDaSessao(sessionId: string, issueId: string): Promise<Chamado | null> {
  const linhas = (await prisma.$queryRaw`
    SELECT i.id::text AS id, i.project_id::text AS "projectId", p.identifier || '-' || i.sequence_id AS label
      FROM issues i JOIN projects p ON p.id = i.project_id
     WHERE i.id::text = ${issueId} AND i.deleted_at IS NULL
       AND i.external_source = 'chat' AND i.external_id = ${sessionId}
     LIMIT 1`) as Chamado[];
  return linhas[0] ?? null;
}

export async function linkChamado(sessionId: string, issueId: string) {
  const chamado = await findChamadoDaSessao(sessionId, issueId);
  if (!chamado) return null;
  const sessao = await prisma.chatSession.update({
    where: { id: sessionId },
    data: { issueId: chamado.id, issueProjectId: chamado.projectId, issueLabel: chamado.label },
  });
  await persistAndBroadcast({
    sessionId,
    sender: "system",
    type: "event",
    text: `Chamado ${chamado.label} aberto a partir desta conversa.`,
  });
  sendToWorkspace(sessao.workspaceId, { type: "session.activity", session_id: sessionId });
  return sessao;
}

// ── Chamado fechado encerra o atendimento ─────────────────────────────────────

/** Grupos de etapa que fecham o chamado, com o aviso que a conversa recebe. */
const AVISO_DO_FECHAMENTO: Record<string, (label: string) => string> = {
  completed: (label) => `Chamado ${label} concluído.`,
  cancelled: (label) => `Chamado ${label} cancelado.`,
};

export type ChamadoFechado = {
  issueId: string;
  /** Grupo da etapa em que o chamado entrou (`completed`, `cancelled`, …). */
  grupo: string;
  /** Quem fechou o chamado; nulo quando foi o cliente, pelo portal. */
  closedById: string | null;
};

type ConversaAberta = { id: string; label: string };

/**
 * As conversas ainda abertas que originaram o chamado: a do chat (o chamado
 * aponta para ela em `external_id`, e ela guarda o atalho em `issue_id`) e a
 * ligação (`chat_ligacoes.ticket_id`).
 */
const findConversasAbertasDoChamado = (issueId: string) =>
  prisma.$queryRaw`
    SELECT s.id::text AS id, p.identifier || '-' || i.sequence_id AS label
      FROM issues i
      JOIN projects p ON p.id = i.project_id
      JOIN chat_sessions s ON s.status <> 'closed' AND (
             s.issue_id = i.id
          OR (i.external_source = 'chat' AND s.id::text = i.external_id)
          OR s.id IN (SELECT l.session_id FROM chat_ligacoes l WHERE l.ticket_id = i.id))
     WHERE i.id::text = ${issueId}` as Promise<ConversaAberta[]>;

/**
 * Fechar o chamado encerra o atendimento que o abriu: o cliente fica sabendo
 * que o chamado terminou e a conversa não fica esquecida na caixa. Devolve
 * quantas conversas foram encerradas.
 */
export async function closeConversasDoChamado({ issueId, grupo, closedById }: ChamadoFechado): Promise<number> {
  const buildAviso = AVISO_DO_FECHAMENTO[grupo];
  if (!buildAviso) return 0;
  const conversas = await findConversasAbertasDoChamado(issueId);
  await Promise.all(
    conversas.map(async (conversa) => {
      await persistAndBroadcast({
        sessionId: conversa.id,
        sender: "system",
        type: "event",
        text: buildAviso(conversa.label),
      });
      await closeAtendimento({ sessionId: conversa.id, causa: CAUSA_DO_FIM.CHAMADO, closedById });
    })
  );
  return conversas.length;
}
