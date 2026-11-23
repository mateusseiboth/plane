/**
 * O motivo das decisões sobre a solicitação (recusar, não atendido, reabrir)
 * sai do editor de texto rico (23/11/2026): a tela conta só o texto visível,
 * com o mesmo mínimo do servidor (`modules/solicitacao/motivo-escrito.rules.ts`),
 * e mostra no editor o erro que ele devolver no campo `motivo_html`.
 * Rodar com `bun test core/components/inbox/modals`.
 */
import { describe, expect, it } from "bun:test";
import {
  REGRAS_DA_REABERTURA,
  REGRAS_DA_RECUSA,
  REGRAS_DO_NAO_ATENDIDO,
  readTextoDoHtml,
} from "@/components/inbox/modals/regras-do-motivo";

describe("readTextoDoHtml", () => {
  it("tira a marcação e junta os espaços", () => {
    expect(readTextoDoHtml("<p>Cliente <strong>não</strong> aceitou.</p><p></p>")).toBe("Cliente não aceitou.");
    expect(readTextoDoHtml("<p>a&nbsp;&amp;&nbsp;b</p>")).toBe("a & b");
    expect(readTextoDoHtml("<p></p>")).toBe("");
  });
});

describe("REGRAS_DA_RECUSA", () => {
  it("editor vazio ou texto curto pede o motivo com o mínimo de caracteres", () => {
    expect(REGRAS_DA_RECUSA.findPendencia("<p></p>")).toBe("Escreva o motivo da recusa com pelo menos 10 caracteres.");
    expect(REGRAS_DA_RECUSA.findPendencia("<p><strong>não</strong></p>")).toBe(
      "Escreva o motivo da recusa com pelo menos 10 caracteres."
    );
  });

  it("com o mínimo, nada falta", () => {
    expect(REGRAS_DA_RECUSA.findPendencia("<p>Já existe no menu <em>Relatórios</em>.</p>")).toBeUndefined();
  });

  it("lê a mensagem do campo motivo_html; sem ela, o detalhe; sem nada, um aviso geral", () => {
    expect(REGRAS_DA_RECUSA.readErro({ detail: "x", errors: [{ path: "motivo_html", message: "Curto." }] })).toBe(
      "Curto."
    );
    expect(REGRAS_DA_RECUSA.readErro({ detail: "Sua função não permite." })).toBe("Sua função não permite.");
    expect(REGRAS_DA_RECUSA.readErro(undefined)).toBe("Não foi possível recusar. Tente de novo.");
  });
});

describe("REGRAS_DO_NAO_ATENDIDO", () => {
  it("curto pede o que faltou; com o mínimo, nada falta", () => {
    expect(REGRAS_DO_NAO_ATENDIDO.findPendencia("<p>faltou</p>")).toBe(
      "Escreva o que faltou com pelo menos 10 caracteres."
    );
    expect(REGRAS_DO_NAO_ATENDIDO.findPendencia("<p>O cliente ainda não emite a guia.</p>")).toBeUndefined();
  });

  it("sem resposta do servidor, avisa que não devolveu", () => {
    expect(REGRAS_DO_NAO_ATENDIDO.readErro(undefined)).toBe("Não foi possível devolver para a triagem. Tente de novo.");
  });
});

describe("REGRAS_DA_REABERTURA", () => {
  it("curto pede o motivo da reabertura; com o mínimo, nada falta", () => {
    expect(REGRAS_DA_REABERTURA.findPendencia("<p>insiste</p>")).toBe(
      "Escreva por que reabrir com pelo menos 10 caracteres."
    );
    expect(REGRAS_DA_REABERTURA.findPendencia("<p>O cliente não aceitou a recusa.</p>")).toBeUndefined();
  });

  it("sem resposta do servidor, avisa que não reabriu", () => {
    expect(REGRAS_DA_REABERTURA.readErro(undefined)).toBe("Não foi possível reabrir. Tente de novo.");
  });
});
