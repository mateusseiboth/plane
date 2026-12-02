/**
 * E-mail e telefone que o cliente informa no pré-chat do site. São obrigatórios
 * e voltam para o campo certo quando recusados; o telefone é guardado no mesmo
 * formato do WhatsApp (só dígitos, com DDI), que é o que o cadastro de
 * Responsáveis e o histórico do cliente comparam. Puro, sem banco.
 */
import { describe, expect, it } from "bun:test";
import { parseContatoDoPrechat } from "@/prechat";

describe("parseContatoDoPrechat", () => {
  it("aceita e-mail e telefone, normalizando os dois", () => {
    expect(parseContatoDoPrechat({ email: "  Maria@Prefeitura.MS.gov.br ", phone: "(67) 99999-0000" })).toEqual({
      ok: true,
      data: { email: "maria@prefeitura.ms.gov.br", phone: "5567999990000" },
    });
  });

  it("telefone que já vem com DDI fica como está", () => {
    const resultado = parseContatoDoPrechat({ email: "a@b.com", phone: "+55 67 3333-4444" });
    expect(resultado).toEqual({ ok: true, data: { email: "a@b.com", phone: "556733334444" } });
  });

  it("exige os dois, cada um no próprio campo", () => {
    expect(parseContatoDoPrechat({})).toEqual({
      ok: false,
      errors: [
        { path: "email", message: "Informe o e-mail." },
        { path: "phone", message: "Informe o telefone." },
      ],
    });
  });

  it("recusa e-mail sem domínio e telefone sem DDD", () => {
    expect(parseContatoDoPrechat({ email: "maria@", phone: "9999-0000" })).toEqual({
      ok: false,
      errors: [
        { path: "email", message: "E-mail inválido." },
        { path: "phone", message: "Telefone inválido. Informe com DDD." },
      ],
    });
  });
});
