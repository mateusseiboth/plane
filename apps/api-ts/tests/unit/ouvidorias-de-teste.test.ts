/**
 * Ouvidorias de teste para homologação: uma por modelo, rodando entre as
 * entidades com CNPJ, marcadas pelo protocolo para o seed não duplicar.
 */
import { describe, expect, it } from "bun:test";
import { PROTOCOLO_DE_TESTE, buildOuvidoriasDeTeste } from "@scripts/ouvidorias-de-teste";

const AGORA = new Date("2026-11-27T15:00:00Z");
const entidades = [
  { id: "e1", cnpj: "03.501.509/0001-06" },
  { id: "e2", cnpj: "15.461.510/0001-33" },
];

describe("buildOuvidoriasDeTeste", () => {
  const linhas = buildOuvidoriasDeTeste({ workspaceId: "ws", entidades, leitorId: "u1", agora: AGORA });

  it("traz sugestões e reclamações, cada uma com protocolo de teste único", () => {
    expect(linhas.length).toBeGreaterThanOrEqual(8);
    expect(new Set(linhas.map((l) => l.kind))).toEqual(new Set(["sugestao", "reclamacao"]));
    expect(new Set(linhas.map((l) => l.protocol)).size).toBe(linhas.length);
    expect(linhas.every((l) => l.protocol?.startsWith(PROTOCOLO_DE_TESTE))).toBe(true);
  });

  it("reveza as entidades e grava o CNPJ só com os números", () => {
    expect(linhas[0]).toMatchObject({ workspaceId: "ws", entityId: "e1", cnpj: "03501509000106" });
    expect(linhas[1]).toMatchObject({ entityId: "e2", cnpj: "15461510000133" });
  });

  it("deixa a maioria sem leitura e algumas já lidas, depois de recebidas", () => {
    const lidas = linhas.filter((l) => l.readAt);
    expect(lidas.length).toBeGreaterThan(0);
    expect(lidas.length).toBeLessThan(linhas.length / 2);
    expect(lidas.every((l) => l.readById === "u1" && (l.readAt as Date) > (l.createdAt as Date))).toBe(true);
    expect(linhas.filter((l) => !l.readAt).every((l) => l.readById === null)).toBe(true);
  });

  it("espalha a chegada no passado, da mais recente para a mais antiga", () => {
    const datas = linhas.map((l) => (l.createdAt as Date).getTime());
    expect(datas.every((d) => d < AGORA.getTime())).toBe(true);
    expect(datas.toSorted((a, b) => b - a)).toEqual(datas);
  });

  it("sem leitor, nenhuma sai lida", () => {
    const semLeitor = buildOuvidoriasDeTeste({ workspaceId: "ws", entidades, leitorId: null, agora: AGORA });
    expect(semLeitor.every((l) => l.readAt === null && l.readById === null)).toBe(true);
  });

  it("sem entidade com CNPJ não há o que criar", () => {
    expect(buildOuvidoriasDeTeste({ workspaceId: "ws", entidades: [], leitorId: "u1", agora: AGORA })).toEqual([]);
  });
});
