/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { TOAST_TYPE, setToast } from "@plane/propel/toast";
import type { ErroDoDisparo } from "@/services/disparo.service";

// Classes das abas do disparo, no mesmo visual da configuração do chat.
export const CAIXA =
  "w-full rounded-lg border border-subtle bg-layer-1 px-3 py-2 text-13 text-primary outline-none transition-colors placeholder:text-placeholder focus:border-accent-strong";
export const BOTAO =
  "rounded-lg bg-accent-primary px-4 py-2 text-13 font-medium text-on-color transition-colors hover:bg-accent-primary-hover disabled:opacity-50";
export const BOTAO_SECUNDARIO =
  "rounded-lg border border-subtle px-3 py-2 text-13 text-secondary transition-colors hover:bg-layer-1 hover:text-primary disabled:opacity-50";
/** Botão só com ícone, nas ações de cada linha. */
export const BOTAO_DE_ICONE =
  "grid size-8 place-items-center rounded-lg text-tertiary transition-colors hover:bg-layer-2 hover:text-primary";
export const ROTULO = "mb-1.5 block text-12 font-medium text-secondary";
export const ERRO_DO_CAMPO = "mt-1 text-11 text-danger-primary";
export const TABELA = "w-full text-left text-13";
export const CABECALHO = "border-b border-subtle bg-layer-1 text-11 font-medium tracking-wide text-tertiary uppercase";
export const CELULA = "px-4 py-3";

export const toastErro = (e: unknown, padrao: string) =>
  setToast({ type: TOAST_TYPE.ERROR, title: "Erro", message: (e as ErroDoDisparo)?.detail || padrao });

export const toastSucesso = (message: string) => setToast({ type: TOAST_TYPE.SUCCESS, title: "Pronto", message });

export const formatDataHora = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
