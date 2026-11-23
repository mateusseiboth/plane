/**
 * A entidade que o chamado mostra (23/11/2026). A lista compartilhada só traz
 * as ATIVAS; a do chamado pode estar inativa, e aí vale a que veio com ele.
 * Buscar a lista de novo até achar a inativa deixava a tela num laço infinito
 * de pedidos.
 */
import { describe, expect, it } from "bun:test";
import { readEntidadeDoChamado } from "@/helpers/entidade-do-chamado.helper";

const ATIVA = { id: "e1", name: "Câmara" };
const INATIVA = { id: "e2", name: "Prefeitura antiga" };

describe("readEntidadeDoChamado", () => {
  it("a da lista de ativas, quando está lá", () => {
    expect(readEntidadeDoChamado([ATIVA], { entity_id: "e1", entity: null })).toBe(ATIVA);
  });

  it("inativa: a que veio com o chamado", () => {
    expect(readEntidadeDoChamado([ATIVA], { entity_id: "e2", entity: INATIVA })).toBe(INATIVA);
  });

  it("sem entidade, nenhuma", () => {
    expect(readEntidadeDoChamado([ATIVA], { entity_id: null })).toBeNull();
    expect(readEntidadeDoChamado(undefined, { entity_id: "e9" })).toBeNull();
  });
});
