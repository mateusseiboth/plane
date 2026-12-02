/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Largura da lista de atendimentos, que o atendente arrasta. Puro.

export const LARGURA_DA_LISTA = { min: 240, max: 560, padrao: 288 } as const;

/** Chave no localStorage: a largura escolhida vale para as próximas visitas. */
export const CHAVE_DA_LARGURA = "chat:largura-da-lista";

const clamp = (valor: number) => Math.min(Math.max(valor, LARGURA_DA_LISTA.min), LARGURA_DA_LISTA.max);

export const clampLargura = (inicial: number, deslocamento: number): number => clamp(inicial + deslocamento);

export function readLarguraSalva(valor: string | null): number {
  const numero = Number(valor);
  return valor && Number.isFinite(numero) ? clamp(numero) : LARGURA_DA_LISTA.padrao;
}
