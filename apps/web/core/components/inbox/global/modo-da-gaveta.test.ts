/**
 * A solicitação abre numa gaveta à direita da lista global, sem trocar de tela
 * (23/11/2026). Dá para alternar para tela cheia e voltar.
 */
import { describe, expect, it } from "bun:test";
import { buildSolicitacaoAberta, readProximoModo } from "@/components/inbox/global/modo-da-gaveta";

describe("readProximoModo", () => {
  it("alterna entre a lateral e a tela cheia", () => {
    expect(readProximoModo("lateral")).toBe("tela-cheia");
    expect(readProximoModo("tela-cheia")).toBe("lateral");
  });
});

describe("buildSolicitacaoAberta", () => {
  it("o sistema e o chamado da linha clicada", () => {
    expect(buildSolicitacaoAberta({ project: { id: "p1" }, issue: { id: "i1" } })).toEqual({
      projectId: "p1",
      issueId: "i1",
    });
  });

  it("linha sem sistema ou sem chamado não abre nada", () => {
    expect(buildSolicitacaoAberta({ project: null, issue: { id: "i1" } })).toBeNull();
    expect(buildSolicitacaoAberta({ project: { id: "p1" }, issue: null })).toBeNull();
  });
});
