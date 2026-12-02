/**
 * Chamado concluído ou cancelado avisa o chat, que encerra o atendimento que o
 * originou (conversa ou ligação). O aviso nunca derruba a movimentação: o
 * chamado já mudou de etapa quando ele sai. Sem banco: o `fetch` é injetado.
 */
import { describe, expect, it } from "bun:test";
import { sendChamadoFechadoAoChat } from "@utils/conversa-do-chamado";

type Chamada = { url: string; init: RequestInit };

function buildBuscar(resposta: () => Promise<Response> = async () => Response.json({ encerradas: 1 })) {
  const chamadas: Chamada[] = [];
  const buscar = (async (url: string, init: RequestInit) => {
    chamadas.push({ url, init });
    return resposta();
  }) as unknown as typeof fetch;
  return { chamadas, buscar };
}

const OPCOES = { chatUrl: "http://chat.local", token: "segredo" };

describe("sendChamadoFechadoAoChat", () => {
  it.each(["completed", "cancelled"])("avisa o chat quando o chamado entra em %s", async (grupo) => {
    const { chamadas, buscar } = buildBuscar();

    await sendChamadoFechadoAoChat({ issueId: "issue-1", grupo, autorId: "user-1" }, { ...OPCOES, buscar });

    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.url).toBe("http://chat.local/internal/chamados/issue-1/fechado/");
    expect(chamadas[0]!.init.method).toBe("POST");
    expect(new Headers(chamadas[0]!.init.headers).get("x-service-token")).toBe("segredo");
    expect(JSON.parse(String(chamadas[0]!.init.body))).toEqual({ grupo, closed_by: "user-1" });
  });

  it.each(["backlog", "unstarted", "started", "triage"])(
    "não chama o chat quando o chamado vai para %s",
    async (grupo) => {
      const { chamadas, buscar } = buildBuscar();

      await sendChamadoFechadoAoChat({ issueId: "issue-1", grupo, autorId: null }, { ...OPCOES, buscar });

      expect(chamadas).toHaveLength(0);
    }
  );

  it("sem o segredo de serviço não há integração e nada é chamado", async () => {
    const { chamadas, buscar } = buildBuscar();

    await sendChamadoFechadoAoChat(
      { issueId: "issue-1", grupo: "completed", autorId: null },
      { chatUrl: "http://chat.local", token: undefined, buscar }
    );

    expect(chamadas).toHaveLength(0);
  });

  it("chat fora do ar não derruba a movimentação do chamado", async () => {
    const { buscar } = buildBuscar(() => Promise.reject(new Error("ECONNREFUSED")));

    await expect(
      sendChamadoFechadoAoChat({ issueId: "issue-1", grupo: "completed", autorId: null }, { ...OPCOES, buscar })
    ).resolves.toBeUndefined();
  });
});
