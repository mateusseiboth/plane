/**
 * O motivo das decisões sobre a solicitação (recusar, não atendido, reabrir)
 * chega do editor de texto rico em `motivo_html` (23/11/2026). O HTML passa
 * pela lista de permissão do portal e o mínimo conta só o texto visível. O
 * `motivo` em texto puro continua valendo para quem já chamava assim.
 */
import { describe, expect, it } from "bun:test";
import { buildComentarioComMotivo, readMotivoEscrito } from "@modules/solicitacao/motivo-escrito.rules";

const SEM_MOTIVO = "Escreva o motivo com pelo menos 10 caracteres.";

const readErro = (corpo: Record<string, unknown>) => {
  try {
    readMotivoEscrito(corpo, SEM_MOTIVO);
    return null;
  } catch (erro) {
    return erro as { status: number; path: string; message: string };
  }
};

describe("readMotivoEscrito", () => {
  it("texto rico: fica a formatação, sai o que não está na lista de permissão", () => {
    const motivo = readMotivoEscrito(
      { motivo_html: '<p>Cliente <strong>não aceitou</strong> a recusa.</p><script>alert(1)</script><img src="x">' },
      SEM_MOTIVO
    );
    expect(motivo.html).toBe("<p>Cliente <strong>não aceitou</strong> a recusa.</p>");
    expect(motivo.texto).toBe("Cliente não aceitou a recusa.");
  });

  it("texto rico curto volta para o campo motivo_html", () => {
    expect(readErro({ motivo_html: "<p><strong>curto</strong></p>" })).toEqual({
      status: 400,
      path: "motivo_html",
      message: SEM_MOTIVO,
    });
    expect(readErro({ motivo_html: "<p></p>" })?.path).toBe("motivo_html");
  });

  it("texto puro é escapado e vira parágrafo", () => {
    const motivo = readMotivoEscrito({ motivo: "  <b>duplicado</b> do outro\nchamado  " }, SEM_MOTIVO);
    expect(motivo.html).toBe("<p>&lt;b&gt;duplicado&lt;/b&gt; do outro<br />chamado</p>");
    expect(motivo.texto).toBe("<b>duplicado</b> do outro\nchamado");
  });

  it("texto puro curto ou ausente volta para o campo motivo", () => {
    expect(readErro({ motivo: "não" })?.path).toBe("motivo");
    expect(readErro({})?.path).toBe("motivo");
  });
});

describe("buildComentarioComMotivo", () => {
  it("o título em negrito e o motivo logo abaixo", () => {
    const motivo = { html: "<p>Cliente <em>insiste</em>.</p>", texto: "Cliente insiste." };
    expect(buildComentarioComMotivo("Solicitação reaberta.", motivo)).toEqual({
      html: "<p><strong>Solicitação reaberta.</strong></p><p>Cliente <em>insiste</em>.</p>",
      texto: "Solicitação reaberta. Cliente insiste.",
    });
  });
});
