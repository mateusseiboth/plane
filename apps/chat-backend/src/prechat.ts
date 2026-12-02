/**
 * Contato que o cliente informa no pré-chat do site: e-mail e telefone.
 *
 * São obrigatórios porque é com eles que o atendente cadastra ou acha o
 * Responsável do cliente; sem eles o cadastro começava do zero. O telefone é
 * guardado como o do WhatsApp (só dígitos, com DDI): é esse o formato que
 * `entity_contacts.phone_digits` e o histórico do cliente comparam.
 *
 * Puro: não lê banco.
 */

import { erro, finish, isBlank, type CampoComErro, type Resultado } from "@/ligacoes/payload";
import { telefoneWithDdi } from "@/responsaveis";

export type ContatoDoPrechat = { email: string; phone: string };

/** Mesma expressão do api-ts (`@utils/email-valido`): recusa só o que claramente não é endereço. */
const EMAIL = /^[^\s@;,]+@[^\s@;,]+\.[^\s@;,]+$/;
/** DDI + DDD + número: 12 ou 13 dígitos no Brasil; até 15 pela regra internacional. */
const DIGITOS_DO_TELEFONE = { min: 12, max: 15 };
const LIMITE_DO_EMAIL = 254;

const readEmail = (valor: unknown) => String(valor).trim().toLowerCase().slice(0, LIMITE_DO_EMAIL);

const isTelefoneValido = (digitos: string) =>
  digitos.length >= DIGITOS_DO_TELEFONE.min && digitos.length <= DIGITOS_DO_TELEFONE.max;

function findErroDoEmail(valor: unknown): CampoComErro | null {
  if (isBlank(valor)) return erro("email", "Informe o e-mail.");
  return EMAIL.test(readEmail(valor)) ? null : erro("email", "E-mail inválido.");
}

function findErroDoTelefone(valor: unknown): CampoComErro | null {
  if (isBlank(valor)) return erro("phone", "Informe o telefone.");
  return isTelefoneValido(telefoneWithDdi(String(valor))) ? null : erro("phone", "Telefone inválido. Informe com DDD.");
}

export function parseContatoDoPrechat(corpo: { email?: unknown; phone?: unknown }): Resultado<ContatoDoPrechat> {
  const errors = [findErroDoEmail(corpo.email), findErroDoTelefone(corpo.phone)].filter(
    (e): e is CampoComErro => e !== null
  );
  return finish(errors, () => ({ email: readEmail(corpo.email), phone: telefoneWithDdi(String(corpo.phone)) }));
}
