/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { TEntityContact } from "@plane/types";
import { formatTelefone, toCampoDeData } from "@/components/entity-contacts/helpers";

export type TFormulario = {
  name: string;
  entity_id: string;
  type_id: string;
  email: string;
  phone: string;
  birth_date: string;
  notes: string;
  is_active: boolean;
  receive_messages: boolean;
  project_ids: string[];
};

export const FORMULARIO_VAZIO: TFormulario = {
  name: "",
  entity_id: "",
  type_id: "",
  email: "",
  phone: "",
  birth_date: "",
  notes: "",
  is_active: true,
  receive_messages: true,
  project_ids: [],
};

export function toFormulario(contact: TEntityContact | null | undefined, entidadePadrao: string): TFormulario {
  if (!contact) return { ...FORMULARIO_VAZIO, entity_id: entidadePadrao };
  return {
    name: contact.name ?? "",
    entity_id: contact.entity_id ?? entidadePadrao,
    type_id: contact.type_id ?? "",
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    birth_date: toCampoDeData(contact.birth_date),
    notes: contact.notes ?? "",
    is_active: contact.is_active ?? true,
    receive_messages: contact.receive_messages ?? true,
    project_ids: contact.project_ids ?? [],
  };
}

/** O que já se sabe de quem será cadastrado (a conversa do chat, a busca da visita). */
export type SugestaoDoContato = { name?: string | null; email?: string | null; phone?: string | null };

/**
 * Valores com que o formulário abre. Ao EDITAR, o cadastro manda; a sugestão só
 * preenche o que estaria em branco num cadastro novo.
 */
export function buildFormularioInicial({
  contact,
  entityId,
  sugestao,
}: {
  contact: TEntityContact | null | undefined;
  entityId: string;
  sugestao: SugestaoDoContato;
}): TFormulario {
  const inicial = toFormulario(contact, entityId);
  if (contact) return inicial;
  return {
    ...inicial,
    name: sugestao.name || inicial.name,
    email: sugestao.email || inicial.email,
    phone: formatTelefone(sugestao.phone || inicial.phone),
  };
}
