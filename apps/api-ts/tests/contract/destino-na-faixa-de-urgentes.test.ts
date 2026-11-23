/**
 * Faixa de URGENTES (23/11/2026): cada urgente mostra o número anual do chamado
 * ("2851-2026") e diz em que pé está a solicitação, para o clique abrir a
 * solicitação (aceitar ou recusar) enquanto ela não foi aceita, e o chamado
 * depois. Aceitar ou recusar urgente é a ação `intake.review_urgent`, que vem
 * para todas as funções; o pedido sem urgência continua só com quem tria.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { seedWorkflowRoles } from "@utils/permissions";
import { cleanDb } from "@tests/helpers/setup";
import {
  apiClient,
  buildPedidoDeSolicitacao,
  createApiToken,
  createIssue,
  createProject,
  createState,
  createUser,
  createWorkspace,
} from "@tests/helpers/factory";

type Urgente = { id: string; ticket_number: string | null; solicitacao_status: number | null };

let wsId: string;
let wsSlug: string;
let base: string;
let atendimento: ReturnType<typeof apiClient>;
let sistemaId: string;

const createPessoa = async (key: string) => {
  const user = await createUser();
  const funcao = await prisma.workflowRole.findFirstOrThrow({ where: { workspaceId: wsId, key, deletedAt: null } });
  await prisma.workspaceMember.create({
    data: { workspaceId: wsId, memberId: user.id, role: funcao.level, workflowRoleId: funcao.id, isActive: true },
  });
  await prisma.projectMember.create({
    data: { projectId: sistemaId, workspaceId: wsId, memberId: user.id, role: funcao.level, workflowRoleId: funcao.id },
  });
  return apiClient((await createApiToken(user.id)).token);
};

const openSolicitacao = async (name: string, priority: string) =>
  (
    (await (
      await atendimento.post(`${base}/inbox-issues/`, await buildPedidoDeSolicitacao(wsId, { name, priority }))
    ).json()) as { id: string }
  ).id;

const readFaixa = async () => {
  const res = await atendimento.get(`/workspaces/${wsSlug}/urgent-issues/`);
  expect(res.status).toBe(200);
  return (await res.json()) as Urgente[];
};

beforeAll(async () => {
  await cleanDb();
  const dono = await createUser();
  const ws = await createWorkspace(dono.id);
  wsId = ws.id;
  wsSlug = ws.slug;
  await seedWorkflowRoles(prisma, ws.id);
  const sistema = await createProject(ws.id, dono.id, { identifier: "RECURS" });
  sistemaId = sistema.id;
  await Promise.all([
    createState(sistema.id, ws.id, { name: "Em Análise", group: "started" }),
    createState(sistema.id, ws.id, { name: "Cancelado", group: "cancelled" }),
  ]);
  base = `/workspaces/${ws.slug}/projects/${sistema.id}`;
  atendimento = await createPessoa("atendimento");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("destino na faixa de urgentes", () => {
  it("cada urgente traz o número anual do chamado", async () => {
    const id = await openSolicitacao("Folha não fecha", "urgent");
    const chamado = await prisma.issue.findUniqueOrThrow({ where: { id } });
    const urgente = (await readFaixa()).find((u) => u.id === id);
    expect(urgente?.ticket_number).toBe(`${chamado.ticketSequence}-${chamado.ticketYear}`);
  });

  it("solicitação ainda não aceita volta com o status, para o clique abrir a triagem", async () => {
    const id = await openSolicitacao("Ponto não importa", "urgent");
    expect((await readFaixa()).find((u) => u.id === id)?.solicitacao_status).toBe(-2);
  });

  it("urgente aberto direto como chamado não tem solicitação", async () => {
    const triagem = await prisma.state.findFirstOrThrow({ where: { projectId: sistemaId, group: "triage" } });
    const chamado = await createIssue(sistemaId, wsId, { name: "Direto", stateId: triagem.id, priority: "urgent" });
    expect((await readFaixa()).find((u) => u.id === chamado.id)?.solicitacao_status).toBeNull();
  });

  it("quem não tria aceita a solicitação urgente, e a faixa passa a mandar ao chamado", async () => {
    const id = await openSolicitacao("eSocial travado", "urgent");
    expect((await atendimento.patch(`${base}/inbox-issues/${id}/`, { status: 1 })).status).toBe(200);
    expect((await readFaixa()).find((u) => u.id === id)?.solicitacao_status).toBe(1);
  });

  it("quem não tria recusa a solicitação urgente com o motivo", async () => {
    const id = await openSolicitacao("Pedido em dobro", "urgent");
    const res = await atendimento.patch(`${base}/inbox-issues/${id}/`, {
      status: -1,
      motivo: "Já aberto em outro chamado do mesmo cliente.",
    });
    expect(res.status).toBe(200);
  });

  it("sem urgência, quem não tria continua sem decidir", async () => {
    const id = await openSolicitacao("Relatório novo", "high");
    expect((await atendimento.patch(`${base}/inbox-issues/${id}/`, { status: 1 })).status).toBe(403);
  });
});
