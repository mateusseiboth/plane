/**
 * Solicitação devolvida à Qualidade (reaberta ou "Não atendido", 23/11/2026):
 * volta com prioridade alta e fica marcada como devolvida enquanto espera a
 * triagem, para vir primeiro na lista, com contorno e etiqueta.
 */
import { describe, expect, it } from "bun:test";
import { isDevolvido, readPrioridadeDoDevolvido } from "@modules/solicitacao/devolucao-a-triagem.rules";

describe("readPrioridadeDoDevolvido", () => {
  it("vira alta", () => {
    for (const prioridade of ["none", "low", "medium", "high", null]) {
      expect(readPrioridadeDoDevolvido(prioridade)).toBe("high");
    }
  });

  it("urgente continua urgente", () => {
    expect(readPrioridadeDoDevolvido("urgent")).toBe("urgent");
  });
});

describe("isDevolvido", () => {
  const devolvidoEm = new Date("2026-11-23T10:00:00Z");

  it("devolvido e ainda na triagem", () => {
    expect(isDevolvido({ devolvidoEm, grupoDaEtapa: "triage" })).toBe(true);
  });

  it("saiu da triagem: já foi tratado", () => {
    expect(isDevolvido({ devolvidoEm, grupoDaEtapa: "started" })).toBe(false);
  });

  it("nunca devolvido", () => {
    expect(isDevolvido({ devolvidoEm: null, grupoDaEtapa: "triage" })).toBe(false);
  });
});
