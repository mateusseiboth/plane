/**
 * Quem vê o botão Reabrir na solicitação recusada (23/11/2026): o cliente não
 * aceitou a recusa. Mesmo corte do servidor
 * (`apps/api-ts/src/modules/solicitacao/reabertura-da-solicitacao.rules.ts`):
 * quem abriu, o Atendimento (intake.create) ou quem tria (intake.review).
 */
import { describe, expect, it } from "bun:test";
import { isReaberturaPermitida } from "@/components/inbox/content/reabertura-da-solicitacao";

const can = (permitidas: string[]) => (acao: string) => permitidas.includes(acao);
const RECUSADA = -1;

describe("isReaberturaPermitida", () => {
  it("recusada: quem abriu, o Atendimento ou quem tria reabre", () => {
    expect(isReaberturaPermitida({ status: RECUSADA, isQuemAbriu: true, can: can([]) })).toBe(true);
    expect(isReaberturaPermitida({ status: RECUSADA, isQuemAbriu: false, can: can(["intake.create"]) })).toBe(true);
    expect(isReaberturaPermitida({ status: RECUSADA, isQuemAbriu: false, can: can(["intake.review"]) })).toBe(true);
  });

  it("recusada, sem ter aberto e sem a ação: não reabre", () => {
    expect(isReaberturaPermitida({ status: RECUSADA, isQuemAbriu: false, can: can(["issue.view"]) })).toBe(false);
  });

  it("só a recusada se reabre", () => {
    for (const status of [-3, -2, 0, 1, 2, 3, undefined]) {
      expect(isReaberturaPermitida({ status, isQuemAbriu: true, can: can(["intake.review"]) })).toBe(false);
    }
  });
});
