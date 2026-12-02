/**
 * Quem deixou de enxergar uma conversa (transferiu sem `chat.ver_todas`) é
 * desligado dela no socket: sem isso, o atendente anterior seguia recebendo as
 * mensagens e os eventos ("Chamado aberto…") da conversa de outra pessoa.
 * Puro: o hub é o registro em memória.
 */
import { afterEach, describe, expect, it } from "bun:test";
import { detachUserFromSession, register, sendToSession, unregister } from "@/ws/hub";

const registrados: string[] = [];

function createSocket(userId: string, sessionId: string) {
  const recebidos: unknown[] = [];
  const id = crypto.randomUUID();
  register({
    id,
    kind: "attendant",
    workspaceId: `ws-${crypto.randomUUID()}`,
    sessionId,
    userId,
    // A presença vai para o espaço inteiro; aqui só interessa o que é da conversa.
    send: (data) => (data as { type?: string }).type !== "presence" && recebidos.push(data),
    alive: true,
    lastPongAt: Date.now(),
  });
  registrados.push(id);
  return recebidos;
}

afterEach(() => registrados.splice(0).forEach(unregister));

describe("detachUserFromSession", () => {
  it("o atendente desligado não recebe mais os eventos da conversa; o novo dono recebe", () => {
    const sessao = crypto.randomUUID();
    const doAnterior = createSocket("anterior", sessao);
    const doOutraAba = createSocket("anterior", sessao);
    const doNovo = createSocket("novo", sessao);

    detachUserFromSession("anterior", sessao);
    sendToSession(sessao, { type: "message.new" });

    expect(doAnterior).toEqual([]);
    expect(doOutraAba).toEqual([]);
    expect(doNovo).toEqual([{ type: "message.new" }]);
  });

  it("não mexe no socket da mesma pessoa aberto em outra conversa", () => {
    const outra = crypto.randomUUID();
    const recebidos = createSocket("anterior", outra);

    detachUserFromSession("anterior", crypto.randomUUID());
    sendToSession(outra, { type: "message.new" });

    expect(recebidos).toEqual([{ type: "message.new" }]);
  });
});
