/**
 * Quadro de "Todos os chamados" por etapa (23/11/2026). Cada sistema tem o seu
 * id para a mesma etapa, então a coluna é o NOME. Arrastar grava o estado de
 * mesmo nome no sistema do chamado.
 */
import { describe, expect, it } from "bun:test";
import {
  buildEtapasDoQuadro,
  findEstadoDaEtapa,
  readChavesDosGruposDoQuadro,
  readEtapasPermitidas,
} from "@/components/issues/issue-layouts/etapas-do-quadro";

const ESTADOS = [
  { id: "c1", name: "Concluído", group: "completed", sequence: 60000, project_id: "p1" },
  { id: "d1", name: "Em Desenvolvimento", group: "started", sequence: 50000, project_id: "p1" },
  { id: "d2", name: "Em Desenvolvimento", group: "started", sequence: 48000, project_id: "p2" },
  { id: "t1", name: "Triagem", group: "triage", sequence: 5000, project_id: "p1" },
  { id: "t2", name: "Triagem", group: "triage", sequence: 5000, project_id: "p2" },
];

describe("buildEtapasDoQuadro", () => {
  it("uma coluna por nome, na ordem das etapas, com a Triagem primeiro", () => {
    expect(buildEtapasDoQuadro(ESTADOS).map((etapa) => etapa.nome)).toEqual([
      "Triagem",
      "Em Desenvolvimento",
      "Concluído",
    ]);
  });

  it("cada coluna leva um estado da etapa para o ícone", () => {
    expect(buildEtapasDoQuadro(ESTADOS).find((etapa) => etapa.nome === "Triagem")?.estado.group).toBe("triage");
  });
});

describe("findEstadoDaEtapa", () => {
  it("o estado de mesmo nome no sistema do chamado", () => {
    expect(findEstadoDaEtapa(ESTADOS, "p2", "Em Desenvolvimento")).toBe("d2");
    expect(findEstadoDaEtapa(ESTADOS, "p1", "Em Desenvolvimento")).toBe("d1");
  });

  it("sistema sem a etapa não tem para onde ir", () => {
    expect(findEstadoDaEtapa(ESTADOS, "p2", "Concluído")).toBeUndefined();
  });
});

describe("readEtapasPermitidas", () => {
  const nomes: Record<string, string> = { d1: "Em Desenvolvimento", d2: "Em Desenvolvimento", t1: "Triagem" };

  it("os nomes das etapas que o filtro de estado deixa passar", () => {
    expect(readEtapasPermitidas(["d1", "d2", "t1"], (id) => nomes[id])).toEqual(["Em Desenvolvimento", "Triagem"]);
  });

  it("sem filtro de estado, tudo passa", () => {
    expect(readEtapasPermitidas(undefined, (id) => nomes[id])).toBeUndefined();
  });
});

describe("readChavesDosGruposDoQuadro", () => {
  it("o quadro por grupo de estado também tem a coluna da Triagem, primeiro", () => {
    expect(readChavesDosGruposDoQuadro(["backlog", "started"])).toEqual(["triage", "backlog", "started"]);
  });
});
