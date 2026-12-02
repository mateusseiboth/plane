/**
 * W05 contra o servidor de pé (CHAT_URL): "enviar sem o nome" pelo socket do
 * atendente chega ao WhatsApp sem o `*Nome*:` e ao cliente sem o rótulo; os
 * dados técnicos mandados pelo sistema que embute o widget ficam na conversa.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { signClientToken } from "@/auth";
import { CHAT_ACTION } from "@/permissoes";
import {
  CHAT_URL,
  cleanWorkspace,
  configureWorkspace,
  connectAttendant,
  createPessoaComAcoes,
  limparWorkspacePlane,
  resolveTestAttendant,
  signPlaneToken,
  startFakeZapi,
  uniqueWorkspace,
  waitUntil,
  type AttendantSocket,
  type FakeZapi,
} from "@tests/helpers/harness";

const slug = uniqueWorkspace("wsw05e2e");
let zapi: FakeZapi;
let token: string;
let userId: string;
let atendente: AttendantSocket;

beforeAll(async () => {
  zapi = startFakeZapi();
  await configureWorkspace(slug, zapi.baseUrl);
  const user = await resolveTestAttendant();
  userId = user.id;
  token = await signPlaneToken(user.id, user.email);
  atendente = await connectAttendant(slug, token);
}, 30000);

afterAll(async () => {
  atendente?.close();
  zapi?.stop();
  await cleanWorkspace(slug);
  await limparWorkspacePlane(slug);
});

describe("enviar sem o nome do atendente", () => {
  it("o WhatsApp recebe só o texto; o padrão continua com o nome", async () => {
    const s = await prisma.chatSession.create({
      data: {
        workspaceId: slug,
        protocol: `E5-${crypto.randomUUID().slice(0, 12)}`,
        channel: "whatsapp",
        clientPhone: "5567999001122",
        status: "active",
        botState: "done",
        assignedAttendantId: userId,
      },
    });
    zapi.reset();
    atendente.send({ type: "agent.message", session_id: s.id, text: "Com nome" });
    const comNome = await zapi.waitFor((c) => c.action === "send-text" && String(c.body.message).endsWith("Com nome"));
    expect(comNome.body.message).toMatch(/^\*.+\*:\nCom nome$/);
    // O atendente não pode esconder o nome: o pedido de enviar sem ele é ignorado.
    atendente.send({ type: "agent.message", session_id: s.id, text: "Pediu sem nome", without_sender_name: true });
    const pediuSemNome = await zapi.waitFor(
      (c) => c.action === "send-text" && String(c.body.message).endsWith("Pediu sem nome")
    );
    expect(pediuSemNome.body.message).toMatch(/^\*.+\*:\nPediu sem nome$/);
    const gravada = await waitUntil(() =>
      prisma.chatMessage.findFirst({ where: { sessionId: s.id, text: "Pediu sem nome" } })
    );
    expect(gravada?.withoutSenderName).toBe(false);
  });
});

describe("conversa de outro atendente", () => {
  // Direto no banco, já ativa e com dono: pelo POST /sessions/ a fila
  // distribuiria a conversa para o atendente do teste quando ele está online
  // (estado que outros arquivos deixam), desfazendo o dono do colega.
  const createConversaDoColega = async () => {
    const colega = await createPessoaComAcoes(slug, [CHAT_ACTION.ATENDER]);
    const criada = await prisma.chatSession.create({
      data: {
        workspaceId: slug,
        protocol: `AT-${crypto.randomUUID().slice(0, 12)}`,
        channel: "native",
        status: "active",
        botState: "done",
        assignedAttendantId: colega.id,
        clientName: "Cliente do colega",
        clientBrowserId: crypto.randomUUID(),
      },
    });
    return { id: criada.id, token: await signClientToken(criada.id, criada.clientBrowserId!) };
  };

  const connectCliente = async (tokenDoCliente: string) => {
    const ws = new WebSocket(`${CHAT_URL.replace(/^http/, "ws")}/ws?token=${encodeURIComponent(tokenDoCliente)}`);
    const eventos: any[] = [];
    ws.addEventListener("message", (ev) => eventos.push(JSON.parse(String(ev.data))));
    await new Promise<void>((resolve) => ws.addEventListener("open", () => resolve()));
    return { ws, eventos };
  };

  it("quem vê todas lê, mas a mensagem é recusada e não chega ao cliente", async () => {
    const conversa = await createConversaDoColega();
    atendente.send({ type: "agent.message", session_id: conversa.id, text: "no lugar do colega" });
    const recusa = await atendente.waitFor((e) => e.type === "error" && e.session_id === conversa.id);
    expect(recusa.action).toBe("message.send");
    expect(recusa.detail).toBe("Esta conversa é de outro atendente. Você pode ler, mas não responder.");
    expect(await prisma.chatMessage.count({ where: { sessionId: conversa.id, sender: "attendant" } })).toBe(0);

    const historico = await fetch(`${CHAT_URL}/sessions/${conversa.id}/messages/`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(historico.status).toBe(200);
  });

  it("o cliente não vê 'digitando' de quem não é o dono da conversa", async () => {
    const conversa = await createConversaDoColega();
    const cliente = await connectCliente(conversa.token);
    atendente.send({ type: "agent.typing", session_id: conversa.id });
    await Bun.sleep(600);
    expect(cliente.eventos.some((e) => e.type === "typing")).toBe(false);

    await prisma.chatSession.update({ where: { id: conversa.id }, data: { assignedAttendantId: userId } });
    atendente.send({ type: "agent.typing", session_id: conversa.id });
    expect(await waitUntil(() => cliente.eventos.find((e) => e.type === "typing") ?? null)).not.toBeNull();
    cliente.ws.close();
  });
});

describe("dados técnicos do cliente", () => {
  it("o POST /sessions/ guarda só as chaves conhecidas e a conversa retomada completa", async () => {
    const browserId = crypto.randomUUID();
    const post = (clientInfo: unknown) =>
      fetch(`${CHAT_URL}/sessions/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: slug,
          browser_id: browserId,
          name: "Cliente",
          email: "cliente@prefeitura.ms.gov.br",
          phone: "(67) 99999-0000",
          client_info: clientInfo,
        }),
      }).then((r) => r.json() as Promise<any>);
    const criada = await post({ versao: "4.0.1", computador: "PC-01", senha: "x" });
    expect(criada.session.client_info).toEqual({ versao: "4.0.1", computador: "PC-01" });
    const retomada = await post({ so: "Windows 10" });
    expect(retomada.session.id).toBe(criada.session.id);
    expect(retomada.session.client_info).toEqual({ versao: "4.0.1", computador: "PC-01", so: "Windows 10" });
  });
});

describe("contato do pré-chat", () => {
  const post = (corpo: Record<string, unknown>) =>
    fetch(`${CHAT_URL}/sessions/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspace_id: slug, browser_id: crypto.randomUUID(), name: "Maria", ...corpo }),
    });

  it("sem e-mail e telefone a conversa não começa, e o erro volta para cada campo", async () => {
    const res = await post({ email: "maria@" });
    expect(res.status).toBe(400);
    const corpo = (await res.json()) as { errors: Array<{ path: string; message: string }> };
    expect(corpo.errors).toEqual([
      { path: "email", message: "E-mail inválido." },
      { path: "phone", message: "Informe o telefone." },
    ]);
  });

  it("a conversa guarda o e-mail e o telefone para o cadastro do responsável", async () => {
    const res = await post({ email: "Maria@Prefeitura.ms.gov.br", phone: "(67) 3333-4444" });
    expect(res.status).toBe(201);
    const { session } = (await res.json()) as { session: { client_email: string; client_phone: string } };
    expect(session).toMatchObject({ client_email: "maria@prefeitura.ms.gov.br", client_phone: "556733334444" });
  });
});
