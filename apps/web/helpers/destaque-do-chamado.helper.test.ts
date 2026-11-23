/**
 * O contorno do chamado no quadro, na lista e na triagem: o "cliente parado"
 * (urgente) e, desde 23/11/2026, o devolvido à Qualidade (reaberto ou "Não
 * atendido") enquanto espera a triagem.
 */
import { describe, expect, it } from "bun:test";
import { isChamadoEmDestaque } from "@/helpers/destaque-do-chamado.helper";

describe("isChamadoEmDestaque", () => {
  it("urgente tem contorno", () => {
    expect(isChamadoEmDestaque({ priority: "urgent", is_devolvido: false })).toBe(true);
  });

  it("devolvido tem contorno, mesmo com prioridade alta", () => {
    expect(isChamadoEmDestaque({ priority: "high", is_devolvido: true })).toBe(true);
  });

  it("os demais não", () => {
    expect(isChamadoEmDestaque({ priority: "high", is_devolvido: false })).toBe(false);
    expect(isChamadoEmDestaque({ priority: null })).toBe(false);
  });
});
