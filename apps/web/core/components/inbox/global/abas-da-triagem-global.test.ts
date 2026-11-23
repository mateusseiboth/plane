/**
 * Abas das Solicitações globais. "Concluído" é a solicitação atendida; a aceita
 * de chamado concluído fica em "Pendente", com a etiqueta Concluído, até o
 * atendimento confirmar (23/11/2026). "Todos" lista tudo junto.
 */
import { describe, expect, it } from "bun:test";
import {
  ABAS_DA_TRIAGEM_GLOBAL,
  readAbaDaSolicitacao,
  readAbaPadraoDaTriagemGlobal,
  readAbaDaTriagemDoSistema,
  readMensagemDaListaVazia,
} from "@/components/inbox/global/abas-da-triagem-global";

describe("abas da triagem global", () => {
  it("quem só abre pedidos (Atendimento) entra em Concluído", () => {
    expect(readAbaPadraoDaTriagemGlobal(() => false)).toBe("concluido");
  });

  it("quem tria (Qualidade) entra direto nos Pendentes", () => {
    expect(readAbaPadraoDaTriagemGlobal((acao) => acao === "intake.review")).toBe("-2");
  });

  it("começa por Todos e No atendimento (portal e ouvidoria), depois as da triagem e Concluído", () => {
    expect(ABAS_DA_TRIAGEM_GLOBAL.map((aba) => aba.rotulo)).toEqual([
      "Todos",
      "No atendimento",
      "Pendente",
      "Recusado",
      "Adiado",
      "Aceito",
      "Concluído",
      "Duplicado",
    ]);
  });

  it("as duas abas padrão existem na lista", () => {
    const chaves = ABAS_DA_TRIAGEM_GLOBAL.map((aba) => aba.chave);
    expect(chaves).toContain(readAbaPadraoDaTriagemGlobal(() => true));
    expect(chaves).toContain(readAbaPadraoDaTriagemGlobal(() => false));
  });
});

describe("readAbaDaSolicitacao", () => {
  it("usa a situação que a API devolve", () => {
    expect(readAbaDaSolicitacao({ situacao: "concluido", status: 1 })?.rotulo).toBe("Concluído");
    expect(readAbaDaSolicitacao({ situacao: "1", status: 1 })?.rotulo).toBe("Aceito");
  });

  it("sem situação, cai no status", () => {
    expect(readAbaDaSolicitacao({ status: -2 })?.rotulo).toBe("Pendente");
  });

  it("situação desconhecida não tem aba", () => {
    expect(readAbaDaSolicitacao({ status: 9 })).toBeUndefined();
  });
});

describe("readMensagemDaListaVazia", () => {
  it("cita a aba escolhida", () => {
    expect(readMensagemDaListaVazia("-2")).toBe('Nenhuma solicitação com status "Pendente".');
  });

  it("em Todos não há status a citar", () => {
    expect(readMensagemDaListaVazia("todos")).toBe("Nenhuma solicitação.");
  });
});

describe("readAbaDaTriagemDoSistema", () => {
  it("atendida, recusada e duplicada abrem na aba Fechadas da triagem do sistema", () => {
    for (const status of [3, -1, 2]) expect(readAbaDaTriagemDoSistema(status)).toBe("closed");
  });

  it("pendente, adiada e aceita abrem na aba Abertas", () => {
    for (const status of [-2, 0, 1]) expect(readAbaDaTriagemDoSistema(status)).toBe("open");
  });
});
