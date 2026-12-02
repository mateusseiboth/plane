/**
 * Valores com que o cadastro de Responsável abre. Num cadastro novo, o que já se
 * sabe da conversa (nome, e-mail e telefone que o cliente informou) entra no
 * formulário; ao editar, manda o cadastro. Rodar com
 * `bun test core/components/entity-contacts`.
 */
import { describe, expect, it } from "bun:test";
import type { TEntityContact } from "@plane/types";
import { buildFormularioInicial } from "@/components/entity-contacts/formulario-do-contato";

const SUGESTAO = { name: "Maria", email: "maria@prefeitura.ms.gov.br", phone: "5567999990000" };

describe("buildFormularioInicial", () => {
  it("cadastro novo nasce com nome, e-mail e telefone da conversa", () => {
    const form = buildFormularioInicial({ contact: null, entityId: "ent-1", sugestao: SUGESTAO });
    expect(form).toMatchObject({
      name: "Maria",
      email: "maria@prefeitura.ms.gov.br",
      phone: "(67) 99999-0000",
      entity_id: "ent-1",
    });
  });

  it("sem sugestão o cadastro novo nasce vazio", () => {
    const form = buildFormularioInicial({ contact: null, entityId: "", sugestao: {} });
    expect(form).toMatchObject({ name: "", email: "", phone: "", entity_id: "" });
  });

  it("ao editar, o cadastro manda e a sugestão não sobrescreve nada", () => {
    const contato = { id: "c-1", name: "Maria Silva", email: "", phone: "6733334444" } as TEntityContact;
    const form = buildFormularioInicial({ contact: contato, entityId: "", sugestao: SUGESTAO });
    expect(form).toMatchObject({ name: "Maria Silva", email: "", phone: "6733334444" });
  });
});
