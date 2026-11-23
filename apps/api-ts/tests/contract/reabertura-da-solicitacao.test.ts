/**
 * Reabrir a solicitação recusada (23/11/2026): o cliente não aceitou a recusa,
 * então quem abriu, o Atendimento (intake.create) ou quem tria devolve o pedido
 * para a triagem. Exige o motivo, escrito no editor de texto rico
 * (`motivo_html`), que vira comentário; a Qualidade é avisada no sino.
 *
 * Recusar e "Não atendido" também aceitam o motivo em texto rico.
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
  createState,
  createUser,
  createWorkspace,
} from "@tests/helpers/factory";

type Pessoa = { user: { id: string }; api: ReturnType<typeof apiClient> };

let base: string;
let wsId: string;
let concluido: string;
let qualidade: Pessoa;
let atendente: Pessoa;
let colega: Pessoa;

const MOTIVO_HTML = "<p>O cliente <strong>não aceitou</strong> a recusa.</p><script>alert(1)</script>";

const createPessoa = async (projectId: string, key: string): Promise<Pessoa> => {
  const user = await createUser();
  const funcao = await prisma.workflowRole.findFirstOrThrow({ where: { workspaceId: wsId, key, deletedAt: null } });
  await prisma.workspaceMember.create({
    data: { workspaceId: wsId, memberId: user.id, role: funcao.level, workflowRoleId: funcao.id, isActive: true },
  });
  await prisma.projectMember.create({
    data: { projectId, workspaceId: wsId, memberId: user.id, role: funcao.level, workflowRoleId: funcao.id },
  });
  return { user, api: apiClient((await createApiToken(user.id)).token) };
};

const openSolicitacao = async (name: string) =>
  (
    (await (
      await atendente.api.post(`${base}/inbox-issues/`, await buildPedidoDeSolicitacao(wsId, { name }))
    ).json()) as { id: string }
  ).id;

const openRecusada = async (name: string) => {
  const id = await openSolicitacao(name);
  const res = await qualidade.api.patch(`${base}/inbox-issues/${id}/`, { status: -1, motivo_html: MOTIVO_HTML });
  expect(res.status).toBe(200);
  return id;
};

const reabrir = (api: ReturnType<typeof apiClient>, id: string, motivo_html?: string) =>
  api.post(`${base}/inbox-issues/${id}/reabrir/`, motivo_html === undefined ? {} : { motivo_html });

const readSituacao = async (id: string) => {
  const [chamado, solicitacao] = await Promise.all([
    prisma.issue.findUniqueOrThrow({ where: { id }, include: { state: true } }),
    prisma.intakeIssue.findFirstOrThrow({ where: { issueId: id, deletedAt: null } }),
  ]);
  return { etapa: chamado.state?.group, status: solicitacao.status };
};

const readComentarios = (id: string) =>
  prisma.issueComment.findMany({ where: { issueId: id, deletedAt: null }, orderBy: { createdAt: "asc" } });

beforeAll(async () => {
  await cleanDb();
  const dono = await createUser();
  const ws = await createWorkspace(dono.id);
  wsId = ws.id;
  await seedWorkflowRoles(prisma, ws.id);
  const sistema = await createProject(ws.id, dono.id);
  await Promise.all([
    createState(sistema.id, ws.id, { name: "Em Análise", group: "started" }),
    createState(sistema.id, ws.id, { name: "Cancelado", group: "cancelled" }),
  ]);
  concluido = (await createState(sistema.id, ws.id, { name: "Concluído", group: "completed" })).id;
  base = `/workspaces/${ws.slug}/projects/${sistema.id}`;
  qualidade = await createPessoa(sistema.id, "qualidade");
  atendente = await createPessoa(sistema.id, "atendimento");
  colega = await createPessoa(sistema.id, "atendimento");
}, 60_000);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("motivo em texto rico", () => {
  it("recusar guarda a formatação no comentário e tira o que não é permitido", async () => {
    const id = await openRecusada("Recusa formatada");
    const [comentario] = await readComentarios(id);
    expect(comentario.commentHtml).toContain("<strong>não aceitou</strong>");
    expect(comentario.commentHtml).not.toContain("<script");
    expect(comentario.commentStripped).toContain("O cliente não aceitou a recusa.");
  });

  it("recusar com o editor vazio volta para o campo motivo_html", async () => {
    const id = await openSolicitacao("Recusa vazia");
    const res = await qualidade.api.patch(`${base}/inbox-issues/${id}/`, { status: -1, motivo_html: "<p></p>" });
    expect(res.status).toBe(400);
    const corpo = (await res.json()) as { errors: { path: string }[] };
    expect(corpo.errors.map((e) => e.path)).toEqual(["motivo_html"]);
  });

  it("não atendido aceita o motivo em texto rico", async () => {
    const id = await openSolicitacao("Não atendido formatado");
    await qualidade.api.patch(`${base}/inbox-issues/${id}/`, { status: 1 });
    await prisma.issue.update({ where: { id }, data: { stateId: concluido } });
    const res = await atendente.api.post(`${base}/inbox-issues/${id}/nao-atendido/`, {
      motivo_html: "<p>A guia <em>continua</em> zerada.</p>",
    });
    expect(res.status).toBe(200);
    const comentarios = await readComentarios(id);
    expect(comentarios.some((c) => c.commentHtml?.includes("<em>continua</em>"))).toBe(true);
  });
});

describe("reabrir a solicitação recusada", () => {
  it("sem o motivo não reabre: o erro volta para o campo motivo_html", async () => {
    const id = await openRecusada("Reabrir sem motivo");
    const res = await reabrir(atendente.api, id, "<p>curto</p>");
    expect(res.status).toBe(400);
    const corpo = (await res.json()) as { errors: { path: string }[] };
    expect(corpo.errors.map((e) => e.path)).toEqual(["motivo_html"]);
    expect(await readSituacao(id)).toEqual({ etapa: "cancelled", status: -1 });
  });

  it("quem abriu reabre: volta para a Triagem com a solicitação pendente", async () => {
    const id = await openRecusada("Cliente insiste");
    const res = await reabrir(atendente.api, id, "<p>O cliente <strong>insiste</strong> que precisa do ajuste.</p>");
    expect(res.status).toBe(200);
    expect(await readSituacao(id)).toEqual({ etapa: "triage", status: -2 });
  });

  it("o motivo vira comentário e a Qualidade é avisada no sino", async () => {
    const id = await openRecusada("Reaberta com aviso");
    await reabrir(atendente.api, id, "<p>Cliente mandou print mostrando o erro.</p>");
    const comentarios = await readComentarios(id);
    const reabertura = comentarios.at(-1);
    expect(reabertura?.commentHtml).toContain("Solicitação reaberta");
    expect(reabertura?.commentStripped).toContain("Cliente mandou print mostrando o erro.");
    const aviso = await prisma.notification.findFirst({
      where: { issueId: id, receiverId: qualidade.user.id, data: { path: ["type"], equals: "intake_reopened" } },
    });
    expect(aviso?.title).toBe("Solicitação reaberta: voltou para a triagem");
  });

  it("outro atendente (intake.create), que não abriu, também reabre", async () => {
    const id = await openRecusada("Colega reabre");
    expect((await reabrir(colega.api, id, "<p>Cliente ligou de novo pedindo o ajuste.</p>")).status).toBe(200);
  });

  it("só a solicitação recusada se reabre", async () => {
    const id = await openSolicitacao("Ainda pendente");
    expect((await reabrir(atendente.api, id, "<p>Tentando reabrir o que está aberto.</p>")).status).toBe(400);
  });

  it("sem intake.create, sem intake.review e sem ter aberto: 403", async () => {
    const id = await openRecusada("Sem permissão");
    await prisma.workspaceMember.updateMany({
      where: { workspaceId: wsId, memberId: colega.user.id },
      data: { revokedActions: ["intake.create"] },
    });
    expect((await reabrir(colega.api, id, "<p>Tentativa de quem não pode.</p>")).status).toBe(403);
    await prisma.workspaceMember.updateMany({
      where: { workspaceId: wsId, memberId: colega.user.id },
      data: { revokedActions: [] },
    });
  });
});
