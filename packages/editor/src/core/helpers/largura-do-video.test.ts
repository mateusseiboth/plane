/**
 * Largura do vídeo no editor: começa num tamanho de leitura (não ocupa a
 * modal inteira) e quem edita arrasta para ajustar, sem passar do editor nem
 * ficar pequeno demais para usar os controles.
 */
import { describe, expect, it } from "bun:test";
import { LARGURA_DO_VIDEO, clampLarguraDoVideo, parseLarguraDoVideo } from "./largura-do-video";

describe("clampLarguraDoVideo", () => {
  it("respeita a largura arrastada dentro dos limites", () => {
    expect(clampLarguraDoVideo(360, 800)).toBe(360);
  });

  it("não passa da largura do editor", () => {
    expect(clampLarguraDoVideo(1200, 640)).toBe(640);
  });

  it("não fica menor que o mínimo que mostra os controles", () => {
    expect(clampLarguraDoVideo(50, 800)).toBe(LARGURA_DO_VIDEO.MINIMA);
  });

  it("arredonda para pixel inteiro", () => {
    expect(clampLarguraDoVideo(333.7, 800)).toBe(334);
  });
});

describe("parseLarguraDoVideo", () => {
  it("lê a largura gravada no HTML", () => {
    expect(parseLarguraDoVideo("420")).toBe(420);
  });

  it("valor ausente ou inválido volta nulo", () => {
    expect(parseLarguraDoVideo(null)).toBeNull();
    expect(parseLarguraDoVideo("abc")).toBeNull();
    expect(parseLarguraDoVideo("0")).toBeNull();
  });
});
