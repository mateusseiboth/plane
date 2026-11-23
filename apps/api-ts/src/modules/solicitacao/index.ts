/**
 * `GET /workspaces/:slug/sistemas-para-solicitacao/`
 *
 * Os sistemas para os quais quem tem `intake.create` pode abrir solicitação:
 * TODOS os do espaço, sem filtro por vínculo. O Atendimento abre pedido para
 * qualquer sistema (a triagem é de quem recebe o pedido), e a maioria das
 * pessoas do Atendimento não participa de sistema nenhum, então a listagem de
 * `GET /projects/` (que filtra por vínculo) deixaria o modal vazio.
 *
 * Devolve só id, nome e identificador: é a lista de um seletor.
 *
 * `POST /workspaces/:slug/projects/:project_id/inbox-issues/:issue_id/nao-atendido/`
 *
 * O atendimento diz que o cliente NÃO foi atendido depois que a Qualidade
 * concluiu: exige o motivo (`motivo_html` do editor, ou `motivo` em texto puro)
 * e devolve o chamado para a triagem. Regras em ./atendimento-da-solicitacao.rules,
 * efeitos em ./retorno-a-triagem.service.
 *
 * `POST /workspaces/:slug/projects/:project_id/inbox-issues/:issue_id/reabrir/`
 *
 * A solicitação RECUSADA volta para a triagem porque o cliente não aceitou a
 * recusa: mesmo corte de quem pode e mesmo motivo obrigatório do Não atendido.
 * Regras em ./reabertura-da-solicitacao.rules.
 *
 * `POST .../inbox-issues/:issue_id/encaminhar/` e `.../encerrar-no-atendimento/`
 *
 * A solicitação no atendimento (status -3, portal e ouvidoria): encaminhar
 * leva para a triagem da Qualidade; encerrar exige `resposta_html`, que vai
 * para quem pediu. Regras em ./no-atendimento.rules.
 *
 * `GET /workspaces/:slug/atendentes/`
 *
 * Quem pode receber uma solicitação (ação `intake.create`, o Atendimento): é a
 * lista do seletor de atendente da ouvidoria, pela mesma regra que o servidor
 * confere ao criar.
 *
 * `GET /workspaces/:slug/global-intake-issues/resumo/` e
 * `POST /workspaces/:slug/global-intake-issues/:issue_id/visto/`
 *
 * O número ao lado do item Solicitação/Triagem do menu (resolvidas que quem
 * abriu ainda não viu) e o visto de quem abriu, que devolve o número novo para
 * o menu atualizar na hora. Regras em ./visto-da-solicitacao.service.
 */

import { Elysia } from "elysia";
import prisma from "@db";
import { authPlugin } from "@middleware/auth";
import { markVistoPeloSolicitante, readResumoDaTriagem } from "@modules/solicitacao/visto-da-solicitacao.service";
import { getProjectOrFail, getWorkspaceOrFail, requireWorkspaceMember } from "@utils/workspace";
import { EProjectAction, requireWorkspaceAction, resolveMemberRole, roleCan } from "@utils/permission-checks";
import {
  MENSAGEM_NAO_CONCLUIDO,
  MENSAGEM_SEM_PERMISSAO,
  isAguardandoConfirmacao,
  isQuemConfirmaAtendimento,
  readMotivoDoNaoAtendido,
} from "@modules/solicitacao/atendimento-da-solicitacao.rules";
import { saveRetornoATriagem } from "@modules/solicitacao/retorno-a-triagem.service";
import {
  MENSAGEM_NAO_RECUSADA,
  MENSAGEM_SEM_PERMISSAO as SEM_PERMISSAO_PARA_REABRIR,
  isRecusada,
  readMotivoDaReabertura,
} from "@modules/solicitacao/reabertura-da-solicitacao.rules";
import {
  MENSAGEM_FORA_DO_ATENDIMENTO,
  MENSAGEM_SEM_PERMISSAO as SEM_PERMISSAO_NO_ATENDIMENTO,
  STATUS_NO_ATENDIMENTO,
  isQuemDecideNoAtendimento,
  readRespostaDoEncerramento,
} from "@modules/solicitacao/no-atendimento.rules";
import { closeNoAtendimento, sendParaATriagem } from "@modules/solicitacao/no-atendimento.service";

type DecisaoNoAtendimento =
  | { erro: { status: number; detail: string } }
  | { decisao: { workspaceId: string; projectId: string; issueId: string; autor: { id: string } } };

/** A solicitação que está no atendimento, já conferindo quem decide; `erro` diz o que a rota responde. */
const findDecisaoNoAtendimento = async (
  { slug, project_id, issue_id }: { slug: string; project_id: string; issue_id: string },
  user: { id: string }
): Promise<DecisaoNoAtendimento> => {
  const ws = await getWorkspaceOrFail(slug);
  const { member } = await getProjectOrFail(ws.id, project_id, user.id);
  const solicitacao = await prisma.intakeIssue.findFirst({
    where: { issueId: issue_id, projectId: project_id, deletedAt: null },
    select: { status: true },
  });
  if (!solicitacao) return { erro: { status: 404, detail: "Solicitação não encontrada." } };
  if (!isQuemDecideNoAtendimento(await resolveMemberRole(ws.id, member as any)))
    return { erro: { status: 403, detail: SEM_PERMISSAO_NO_ATENDIMENTO } };
  if (solicitacao.status !== STATUS_NO_ATENDIMENTO)
    return { erro: { status: 400, detail: MENSAGEM_FORA_DO_ATENDIMENTO } };
  return { decisao: { workspaceId: ws.id, projectId: project_id, issueId: issue_id, autor: user } };
};

type SolicitacaoDeQuemConfirma =
  | { erro: { status: number; detail: string } }
  | {
      solicitacao: { status: number; grupoDaEtapa: string | null };
      retorno: { workspaceId: string; projectId: string; issueId: string };
    };

/**
 * A solicitação, já conferindo quem diz se ela foi atendida (quem abriu, o
 * Atendimento ou quem tria): é o mesmo corte do Não atendido e do Reabrir.
 */
const findSolicitacaoDeQuemConfirma = async (
  { slug, project_id, issue_id }: { slug: string; project_id: string; issue_id: string },
  user: { id: string },
  semPermissao: string
): Promise<SolicitacaoDeQuemConfirma> => {
  const ws = await getWorkspaceOrFail(slug);
  const { member } = await getProjectOrFail(ws.id, project_id, user.id);
  const solicitacao = await prisma.intakeIssue.findFirst({
    where: { issueId: issue_id, projectId: project_id, deletedAt: null },
    select: {
      status: true,
      createdById: true,
      issue: { select: { createdById: true, state: { select: { group: true } } } },
    },
  });
  if (!solicitacao) return { erro: { status: 404, detail: "Solicitação não encontrada." } };
  const quemAbriu = solicitacao.createdById ?? solicitacao.issue?.createdById ?? null;
  const role = await resolveMemberRole(ws.id, member as any);
  if (!isQuemConfirmaAtendimento({ isQuemAbriu: quemAbriu === user.id, role }))
    return { erro: { status: 403, detail: semPermissao } };
  return {
    solicitacao: { status: solicitacao.status, grupoDaEtapa: solicitacao.issue?.state?.group ?? null },
    retorno: { workspaceId: ws.id, projectId: project_id, issueId: issue_id },
  };
};

export const solicitacaoModule = new Elysia({ prefix: "/workspaces/:slug" })
  .use(authPlugin)
  .get("/sistemas-para-solicitacao/", async ({ params: { slug }, user }) => {
    const ws = await getWorkspaceOrFail(slug);
    await requireWorkspaceAction(ws.id, user.id, EProjectAction.INTAKE_CREATE);
    return prisma.project.findMany({
      where: { workspaceId: ws.id, deletedAt: null, archivedAt: null },
      select: { id: true, name: true, identifier: true },
      orderBy: { name: "asc" },
    });
  })
  .get("/global-intake-issues/resumo/", async ({ params: { slug }, user }) => {
    const ws = await getWorkspaceOrFail(slug);
    await requireWorkspaceMember(ws.id, user.id);
    return readResumoDaTriagem(ws.id, user.id);
  })
  .post("/projects/:project_id/inbox-issues/:issue_id/nao-atendido/", async ({ params, body, user, set }) => {
    const achado = await findSolicitacaoDeQuemConfirma(params, user, MENSAGEM_SEM_PERMISSAO);
    if ("erro" in achado) {
      set.status = achado.erro.status;
      return { detail: achado.erro.detail };
    }
    if (!isAguardandoConfirmacao(achado.solicitacao)) {
      set.status = 400;
      return { detail: MENSAGEM_NAO_CONCLUIDO };
    }
    const motivo = readMotivoDoNaoAtendido((body ?? {}) as { motivo?: unknown; motivo_html?: unknown });
    await saveRetornoATriagem({ ...achado.retorno, actorId: user.id, motivo, retorno: "nao_atendido" });
    return { id: params.issue_id, status: -2 };
  })
  .post("/projects/:project_id/inbox-issues/:issue_id/reabrir/", async ({ params, body, user, set }) => {
    const achado = await findSolicitacaoDeQuemConfirma(params, user, SEM_PERMISSAO_PARA_REABRIR);
    if ("erro" in achado) {
      set.status = achado.erro.status;
      return { detail: achado.erro.detail };
    }
    if (!isRecusada(achado.solicitacao.status)) {
      set.status = 400;
      return { detail: MENSAGEM_NAO_RECUSADA };
    }
    const motivo = readMotivoDaReabertura((body ?? {}) as { motivo?: unknown; motivo_html?: unknown });
    await saveRetornoATriagem({ ...achado.retorno, actorId: user.id, motivo, retorno: "reaberta" });
    return { id: params.issue_id, status: -2 };
  })
  .get("/atendentes/", async ({ params: { slug }, user }) => {
    const ws = await getWorkspaceOrFail(slug);
    await requireWorkspaceMember(ws.id, user.id);
    const membros = await prisma.workspaceMember.findMany({
      where: { workspaceId: ws.id, isActive: true, deletedAt: null },
      include: { member: { select: { id: true, displayName: true, firstName: true, lastName: true } } },
    });
    const papeis = await Promise.all(membros.map((m) => resolveMemberRole(ws.id, m as any)));
    return membros
      .filter((_, i) => roleCan(papeis[i], EProjectAction.INTAKE_CREATE))
      .map((m) => ({
        id: m.member.id,
        display_name: m.member.displayName || `${m.member.firstName} ${m.member.lastName}`.trim(),
      }))
      .toSorted((a, b) => a.display_name.localeCompare(b.display_name, "pt-BR"));
  })
  .post("/projects/:project_id/inbox-issues/:issue_id/encaminhar/", async ({ params, user, set }) => {
    const achado = await findDecisaoNoAtendimento(params, user);
    if ("erro" in achado) {
      set.status = achado.erro.status;
      return { detail: achado.erro.detail };
    }
    await sendParaATriagem(achado.decisao);
    return { id: params.issue_id, status: -2 };
  })
  .post(
    "/projects/:project_id/inbox-issues/:issue_id/encerrar-no-atendimento/",
    async ({ params, body, user, set, headers }) => {
      const achado = await findDecisaoNoAtendimento(params, user);
      if ("erro" in achado) {
        set.status = achado.erro.status;
        return { detail: achado.erro.detail };
      }
      const resposta = readRespostaDoEncerramento((body ?? {}) as { resposta_html?: unknown });
      await closeNoAtendimento({ ...achado.decisao, autor: user as any, resposta, headers });
      return { id: params.issue_id, status: 3 };
    }
  )
  .post("/global-intake-issues/:issue_id/visto/", async ({ params: { slug, issue_id }, user }) => {
    const ws = await getWorkspaceOrFail(slug);
    await requireWorkspaceMember(ws.id, user.id);
    return markVistoPeloSolicitante(ws.id, issue_id, user.id);
  });
