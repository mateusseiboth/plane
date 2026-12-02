/**
 * Largura da lista de atendimentos, que o atendente arrasta: fica entre o mínimo
 * e o máximo e volta ao padrão quando o valor guardado não presta. Puro.
 * Rodar com `bun test core/components/chat/atendente`.
 */
import { describe, expect, it } from "bun:test";
import { LARGURA_DA_LISTA, clampLargura, readLarguraSalva } from "@/components/chat/atendente/largura-da-lista";

const { min, max, padrao } = LARGURA_DA_LISTA;

describe("clampLargura", () => {
  it("soma o quanto o mouse andou", () => {
    expect(clampLargura(300, 40)).toBe(340);
    expect(clampLargura(300, -20)).toBe(280);
  });

  it("não passa do mínimo nem do máximo", () => {
    expect(clampLargura(300, -1000)).toBe(min);
    expect(clampLargura(300, 1000)).toBe(max);
  });
});

describe("readLarguraSalva", () => {
  it("usa a largura guardada", () => {
    expect(readLarguraSalva("360")).toBe(360);
  });

  it("valor ausente ou estragado volta ao padrão; fora da faixa é ajustado", () => {
    expect(readLarguraSalva(null)).toBe(padrao);
    expect(readLarguraSalva("abc")).toBe(padrao);
    expect(readLarguraSalva("10")).toBe(min);
    expect(readLarguraSalva("9999")).toBe(max);
  });
});
