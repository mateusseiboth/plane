/**
 * Quem decide (aceita, recusa, adia, duplica) uma solicitação: quem tria
 * (`intake.review`) sempre; quem tem `intake.review_urgent` só quando o pedido
 * é urgente, que é o que a faixa de urgentes abre para todos. Sem banco.
 */
import { describe, expect, it } from "bun:test";
import { readAcoesQueDecidemATriagem } from "@modules/solicitacao/decisao-da-triagem.rules";

describe("readAcoesQueDecidemATriagem", () => {
  it("pedido urgente: quem tria ou quem decide urgente", () => {
    expect(readAcoesQueDecidemATriagem("urgent")).toEqual(["intake.review", "intake.review_urgent"]);
  });

  it("pedido sem urgência: só quem tria", () => {
    for (const prioridade of ["high", "medium", "low", "none", null, undefined]) {
      expect(readAcoesQueDecidemATriagem(prioridade)).toEqual(["intake.review"]);
    }
  });
});
