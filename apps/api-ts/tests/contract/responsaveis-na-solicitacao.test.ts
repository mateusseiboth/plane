/**
 * A solicitação e o chamado são o mesmo registro (23/11/2026): os responsáveis
 * e as etiquetas que o chamado tem aparecem na solicitação. O GET da
 * solicitação e a listagem da triagem devolviam o chamado sem eles, e a tela
 * mostrava "Adicionar responsáveis" com o chamado já atribuído.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { seedWorkflowRoles } from "@utils/permissions";
import { cleanDb } from "@tests/helpers/setup";
import {
  apiClient,
  buildPedidoDeSolicitacao,
  createApiToken,
  createProject,
  createUser,
  createWorkspace,
} from "@tests/helpers/factory";

type SolicitacaoLida = { id: string; issue: { id: string; assignee_ids?: string[]; label_ids?: string[] } };

let base: string;
let wsId: string;
let projectId: string;
let api: ReturnType<typeof apiClient>;
let responsaveis: string[];

const openSolicitacao = async (name: string) =>
  (
    (await (await api.post(`${base}/inbox-issues/`, await buildPedidoDeSolicitacao(wsId, { name }))).json()) as {
      id: string;
    }
  ).id;

const assignNoChamado = async (issueId: string) => {
  await prisma.issueAssignee.createMany({
    data: responsaveis.map((assigneeId) => ({ issueId, assigneeId, workspaceId: wsId, projectId })),
  });
  const etiqueta = await prisma.label.create({ data: { name: `Etiqueta ${issueId}`, workspaceId: wsId, projectId } });
  await prisma.issueLabel.create({ data: { issueId, labelId: etiqueta.id, workspaceId: wsId, projectId } });
  return etiqueta.id;
};

// O que o chamado tem de fato: abrir a solicitação já pode atribuir alguém.
const readResponsaveisDoChamado = async (issueId: string) =>
  (await prisma.issueAssignee.findMany({ where: { issueId, deletedAt: null }, select: { assigneeId: true } }))
    .map((r) => r.assigneeId)
    .sort();

const readDaListagem = async (issueId: string) => {
  const corpo = (await (await api.get(`${base}/inbox-issues/?status=-2`)).json()) as { results: SolicitacaoLida[] };
  return corpo.results.find((r) => r.issue.id === issueId);
};

beforeAll(async () => {
  await cleanDb();
  const dono = await createUser();
  const ws = await createWorkspace(dono.id);
  wsId = ws.id;
  await seedWorkflowRoles(prisma, ws.id);
  const sistema = await createProject(ws.id, dono.id);
  projectId = sistema.id;
  base = `/workspaces/${ws.slug}/projects/${sistema.id}`;
  api = apiClient((await createApiToken(dono.id)).token);
  const [fulano, beltrano] = await Promise.all([createUser(), createUser()]);
  responsaveis = [fulano.id, beltrano.id];
}, 60_000);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("responsáveis e etiquetas do chamado na solicitação", () => {
  it("o GET da solicitação devolve os responsáveis e as etiquetas do chamado", async () => {
    const id = await openSolicitacao("Atribuída pelo chamado");
    const etiqueta = await assignNoChamado(id);
    const res = await api.get(`${base}/inbox-issues/${id}/`);
    expect(res.status).toBe(200);
    const { issue } = (await res.json()) as SolicitacaoLida;
    const doChamado = await readResponsaveisDoChamado(id);
    expect(doChamado).toEqual(expect.arrayContaining(responsaveis));
    expect((issue.assignee_ids ?? []).toSorted()).toEqual(doChamado);
    expect(issue.label_ids).toEqual([etiqueta]);
  });

  it("a listagem da triagem também traz os responsáveis e as etiquetas", async () => {
    const id = await openSolicitacao("Atribuída e listada");
    const etiqueta = await assignNoChamado(id);
    const item = await readDaListagem(id);
    expect((item?.issue.assignee_ids ?? []).toSorted()).toEqual(await readResponsaveisDoChamado(id));
    expect(item?.issue.label_ids).toEqual([etiqueta]);
  });

  it("responsável removido do chamado sai da solicitação", async () => {
    const id = await openSolicitacao("Responsável removido");
    await assignNoChamado(id);
    await prisma.issueAssignee.updateMany({
      where: { issueId: id, assigneeId: responsaveis[0] },
      data: { deletedAt: new Date() },
    });
    const { issue } = (await (await api.get(`${base}/inbox-issues/${id}/`)).json()) as SolicitacaoLida;
    expect(issue.assignee_ids).not.toContain(responsaveis[0]);
    expect(issue.assignee_ids).toContain(responsaveis[1]);
  });
});
