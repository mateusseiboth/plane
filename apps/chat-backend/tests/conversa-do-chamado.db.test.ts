/**
 * Fechar o chamado encerra o atendimento que o originou: a conversa do chat
 * (`issues.external_source = 'chat'` ou o atalho `chat_sessions.issue_id`) e a
 * ligação (`chat_ligacoes.ticket_id`). Quem avisa é o api-ts, pela rota
 * interna com o segredo de serviço.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { CAUSA_DO_FIM } from "@/ciclo-de-vida/abandono";
import { closeConversasDoChamado } from "@/chamado";
import { chamadoInternoModule } from "@/chamado-rotas";
import {
  cleanWorkspace,
  configureWorkspace,
  criarWorkspacePlane,
  limparWorkspacePlane,
  startFakeZapi,
  uniqueWorkspace,
  type FakeZapi,
} from "@tests/helpers/harness";

const slug = uniqueWorkspace("wschamado");
let zapi: FakeZapi;
let workspaceUuid: string;
let projeto: string;

async function createSessao(dados: Record<string, unknown> = {}) {
  return prisma.chatSession.create({
    data: {
      workspaceId: slug,
      protocol: `C-${crypto.randomUUID().slice(0, 12)}`,
      channel: "native",
      status: "active",
      botState: "done",
      assignedAttendantId: crypto.randomUUID(),
      ...dados,
    },
  });
}

async function createChamado(sequencia: number, externo: string | null = null) {
  const id = crypto.randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO issues (id, updated_at, project_id, workspace_id, name, sequence_id, external_source, external_id)
     VALUES ($1::uuid, now(), $2::uuid, $3::uuid, 'Chamado', $4, $5, $6)`,
    id,
    projeto,
    workspaceUuid,
    sequencia,
    externo ? "chat" : null,
    externo
  );
  return id;
}

const readSessao = (id: string) => prisma.chatSession.findUniqueOrThrow({ where: { id } });
const readTextos = async (id: string) =>
  (await prisma.chatMessage.findMany({ where: { sessionId: id }, orderBy: { createdAt: "asc" } })).map(
    (m) => m.text ?? ""
  );

beforeAll(async () => {
  zapi = startFakeZapi();
  await configureWorkspace(slug, zapi.baseUrl);
  workspaceUuid = await criarWorkspacePlane(slug);
  projeto = crypto.randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO projects (id, updated_at, workspace_id, name, identifier) VALUES ($1::uuid, now(), $2::uuid, 'SIART', 'SIA')`,
    projeto,
    workspaceUuid
  );
});

afterAll(async () => {
  await cleanWorkspace(slug);
  await prisma.$executeRawUnsafe(`DELETE FROM issues WHERE project_id = $1::uuid`, projeto);
  await prisma.$executeRawUnsafe(`DELETE FROM projects WHERE id = $1::uuid`, projeto);
  await limparWorkspacePlane(slug);
  zapi.stop();
});

describe("closeConversasDoChamado", () => {
  it("encerra a conversa que abriu o chamado, avisando o número do chamado", async () => {
    const s = await createSessao();
    const chamado = await createChamado(42, s.id);
    const atendente = crypto.randomUUID();

    const encerradas = await closeConversasDoChamado({ issueId: chamado, grupo: "completed", closedById: atendente });

    expect(encerradas).toBe(1);
    const depois = await readSessao(s.id);
    expect(depois).toMatchObject({ status: "closed", endKind: CAUSA_DO_FIM.CHAMADO, closedById: atendente });
    expect(depois.abandonType).toBeNull();
    const textos = await readTextos(s.id);
    expect(textos).toContain("Chamado SIA-42 concluído.");
    expect(textos.at(-1)).toContain(s.protocol);
  });

  it("encerra pelo atalho gravado na conversa e diz quando o chamado foi cancelado", async () => {
    const chamado = await createChamado(43);
    const s = await createSessao({ issueId: chamado, issueLabel: "SIA-43" });

    expect(await closeConversasDoChamado({ issueId: chamado, grupo: "cancelled", closedById: null })).toBe(1);
    expect((await readSessao(s.id)).status).toBe("closed");
    expect(await readTextos(s.id)).toContain("Chamado SIA-43 cancelado.");
  });

  it("encerra a ligação vinculada ao chamado", async () => {
    const chamado = await createChamado(44);
    const s = await createSessao({ channel: "phone" });
    await prisma.chatLigacao.create({
      data: { sessionId: s.id, workspaceId: slug, callId: `call-${s.id}`, ticketKind: "issue", ticketId: chamado },
    });

    expect(await closeConversasDoChamado({ issueId: chamado, grupo: "completed", closedById: null })).toBe(1);
    expect((await readSessao(s.id)).status).toBe("closed");
  });

  it("não mexe em conversa já encerrada nem em conversa de outro chamado", async () => {
    const fechada = await createSessao({ status: "closed", closedAt: new Date(), endKind: CAUSA_DO_FIM.ATENDENTE });
    const chamado = await createChamado(45, fechada.id);
    const alheia = await createSessao();
    await createChamado(46, alheia.id);

    expect(await closeConversasDoChamado({ issueId: chamado, grupo: "completed", closedById: null })).toBe(0);
    expect((await readSessao(fechada.id)).endKind).toBe(CAUSA_DO_FIM.ATENDENTE);
    expect((await readSessao(alheia.id)).status).toBe("active");
  });

  it("chamado que voltou a andar não encerra nada", async () => {
    const s = await createSessao();
    const chamado = await createChamado(47, s.id);

    expect(await closeConversasDoChamado({ issueId: chamado, grupo: "started", closedById: null })).toBe(0);
    expect((await readSessao(s.id)).status).toBe("active");
  });
});

describe("POST /internal/chamados/:issueId/fechado/", () => {
  const chamar = (issueId: string, headers: Record<string, string>) =>
    chamadoInternoModule.handle(
      new Request(`http://chat.local/internal/chamados/${issueId}/fechado/`, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ grupo: "completed", closed_by: null }),
      })
    );

  it("só atende com o segredo de serviço", async () => {
    const anterior = process.env.CHAT_SERVICE_TOKEN;
    process.env.CHAT_SERVICE_TOKEN = "segredo-do-teste";
    const s = await createSessao();
    const chamado = await createChamado(48, s.id);

    expect((await chamar(chamado, { "x-service-token": "errado" })).status).toBe(401);
    expect((await readSessao(s.id)).status).toBe("active");

    const ok = await chamar(chamado, { "x-service-token": "segredo-do-teste" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ encerradas: 1 });
    expect((await readSessao(s.id)).status).toBe("closed");

    delete process.env.CHAT_SERVICE_TOKEN;
    expect((await chamar(chamado, { "x-service-token": "segredo-do-teste" })).status).toBe(503);
    process.env.CHAT_SERVICE_TOKEN = anterior;
  });
});
