/**
 * Filtros e agrupamento das visões de "Todos os chamados" (23/11/2026).
 */
import { describe, expect, it } from "bun:test";
import { readAgrupamentoDaVisaoGlobal, readRichFiltersDaVisao } from "@/store/issue/workspace/visao-global";

const DO_MODELO = { state_id__in: "a,b" };

describe("readRichFiltersDaVisao", () => {
  // "Todos os chamados" é visão estática: o filtro vem do modelo do setor ou da
  // barra, que já gravaram antes de a visão terminar de carregar. Zerar aqui
  // fazia a primeira busca sair sem filtro, com os chips na tela.
  it("na visão estática, mantém o filtro que a barra já aplicou", () => {
    expect(readRichFiltersDaVisao({ isVisaoEstatica: true, daVisaoSalva: undefined, atual: DO_MODELO })).toBe(
      DO_MODELO
    );
  });

  it("na visão salva, vale o filtro gravado nela", () => {
    const salvo = { priority__in: "high" };
    expect(readRichFiltersDaVisao({ isVisaoEstatica: false, daVisaoSalva: salvo, atual: DO_MODELO })).toBe(salvo);
  });
});

describe("readAgrupamentoDaVisaoGlobal", () => {
  // Agrupado por grupo de estado, Em Análise, Em Desenvolvimento e Em Teste se
  // misturavam em "Em andamento". Quem tinha esse agrupamento gravado passa a
  // ver uma coluna por etapa.
  it("troca o agrupamento por grupo de estado pelo de etapa", () => {
    expect(
      readAgrupamentoDaVisaoGlobal({ group_by: "state_detail.group", sub_group_by: "state_detail.group" })
    ).toEqual({ group_by: "state_detail.name", sub_group_by: "state_detail.name" });
  });

  it("os demais agrupamentos ficam como estão", () => {
    expect(readAgrupamentoDaVisaoGlobal({ group_by: "priority", sub_group_by: null })).toEqual({
      group_by: "priority",
      sub_group_by: null,
    });
  });
});
