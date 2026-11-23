/**
 * Abas das Solicitações globais (23/11/2026). A aceita (1) com o chamado numa
 * etapa concluída espera o atendimento dizer se o cliente foi atendido: fica
 * em "Pendente", com a etiqueta Concluído (`readSituacao`), até virar atendida
 * (3, aba "Concluído") ou voltar para a triagem (Não atendido). "Aceito" fica
 * só com o que ainda está em curso. "Todos" não filtra.
 */
import { describe, expect, it } from "bun:test";
import {
  FILTRO_RESOLVIDA_NAO_VISTA,
  SITUACAO_CONCLUIDA,
  buildFiltroDaSituacao,
  isResolvidaNaoVista,
  readSituacao,
} from "@utils/situacao-da-solicitacao";

const CHAMADO_CONCLUIDO = { issue: { state: { group: "completed" } } };

describe("readSituacao", () => {
  it("atendida é concluída", () => {
    expect(readSituacao(3, "completed")).toBe(SITUACAO_CONCLUIDA);
  });

  it("aceita com o chamado concluído é concluída", () => {
    expect(readSituacao(1, "completed")).toBe(SITUACAO_CONCLUIDA);
  });

  it("aceita com o chamado em curso continua aceita", () => {
    expect(readSituacao(1, "started")).toBe("1");
    expect(readSituacao(1, null)).toBe("1");
  });

  it("as demais ficam com o próprio status", () => {
    expect(readSituacao(-2, "triage")).toBe("-2");
    expect(readSituacao(-1, "completed")).toBe("-1");
    expect(readSituacao(2, "completed")).toBe("2");
  });
});

describe("buildFiltroDaSituacao", () => {
  it("concluido é só a atendida", () => {
    expect(buildFiltroDaSituacao(["concluido"])).toEqual({ OR: [{ status: 3 }] });
  });

  it("-2 junta as pendentes e as aceitas de chamado concluído, à espera do atendimento", () => {
    expect(buildFiltroDaSituacao(["-2"])).toEqual({
      OR: [{ OR: [{ status: -2 }, { status: 1, ...CHAMADO_CONCLUIDO }] }],
    });
  });

  it("1 deixa de fora as aceitas de chamado concluído", () => {
    expect(buildFiltroDaSituacao(["1"])).toEqual({ OR: [{ status: 1, NOT: CHAMADO_CONCLUIDO }] });
  });

  // `OR: [{}]` o Prisma lê como "nenhuma": todos tem que sair sem o OR.
  it("todos não filtra, mesmo junto de outro valor", () => {
    expect(buildFiltroDaSituacao(["todos"])).toEqual({});
    expect(buildFiltroDaSituacao(["-2", "todos"])).toEqual({});
  });

  it("os demais status filtram pelo número", () => {
    expect(buildFiltroDaSituacao(["0", "-1"])).toEqual({ OR: [{ status: 0 }, { status: -1 }] });
  });

  it("valor que não é status nem aba conhecida é ignorado", () => {
    expect(buildFiltroDaSituacao(["abc", "-1"])).toEqual({ OR: [{ status: -1 }] });
  });
});

// O número do menu continua contando a resolvida, à espera do atendimento ou já atendida.
describe("FILTRO_RESOLVIDA_NAO_VISTA", () => {
  it("atendida ou aceita de chamado concluído, sem o visto de quem abriu", () => {
    expect(FILTRO_RESOLVIDA_NAO_VISTA).toEqual({
      AND: [{ OR: [{ status: 3 }, { status: 1, ...CHAMADO_CONCLUIDO }] }, { vistoPeloSolicitanteEm: null }],
    });
  });
});

// O número do menu Solicitação/Triagem: resolvida que quem abriu ainda não viu.
describe("isResolvidaNaoVista", () => {
  const naoVista = { vistoPeloSolicitanteEm: null };

  it("atendida ou aceita de chamado concluído, sem visto, conta", () => {
    expect(isResolvidaNaoVista({ status: 3, grupoDaEtapa: "completed", ...naoVista })).toBe(true);
    expect(isResolvidaNaoVista({ status: 1, grupoDaEtapa: "completed", ...naoVista })).toBe(true);
  });

  it("depois que quem abriu viu, não conta", () => {
    expect(isResolvidaNaoVista({ status: 3, grupoDaEtapa: "completed", vistoPeloSolicitanteEm: new Date() })).toBe(
      false
    );
  });

  it("o que ainda não terminou não conta", () => {
    expect(isResolvidaNaoVista({ status: 1, grupoDaEtapa: "started", ...naoVista })).toBe(false);
    expect(isResolvidaNaoVista({ status: -2, grupoDaEtapa: "triage", ...naoVista })).toBe(false);
  });
});
