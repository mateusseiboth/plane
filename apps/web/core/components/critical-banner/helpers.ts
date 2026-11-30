/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { generateIssueDetailLink } from "@plane/utils";
import { buildLinkDaSolicitacao } from "@/components/inbox/global/link-da-solicitacao";
import { isPrioridadeUrgente } from "@/helpers/prioridade.helper";
import type { RealtimeEvent } from "@/hooks/use-realtime";

const isEventoDeChamado = (event: RealtimeEvent) => event.entity === "issue";

const isChamadoNaFaixa = (event: RealtimeEvent, idsNaFaixa: readonly string[]) =>
  Boolean(event.id) && idsNaFaixa.includes(event.id as string);

// O publicador que não manda a prioridade (portal, triagem) não diz se o chamado
// é urgente; na dúvida a faixa busca de novo, que é barato.
const isPrioridadeDesconhecida = (event: RealtimeEvent) => event.priority === undefined || event.priority === null;

const isChamadoUrgente = (event: RealtimeEvent) => isPrioridadeUrgente(event.priority);

/**
 * O evento pode mudar a faixa de urgentes? Chamado que já está na faixa pode ter
 * saído (prioridade baixou, etapa concluída, apagado); chamado de fora só entra
 * se for urgente.
 */
export const isEventoDaFaixaDeUrgentes = (event: RealtimeEvent, idsNaFaixa: readonly string[]) =>
  isEventoDeChamado(event) &&
  (isChamadoNaFaixa(event, idsNaFaixa) || isPrioridadeDesconhecida(event) || isChamadoUrgente(event));

type UrgenteNaFaixa = { state: { name: string } | null; setor: string | null };

/** Onde o chamado está: a etapa e o setor, para quem abriu saber com quem está o pedido. */
export const buildOndeEstaNaFaixa = (urgente: UrgenteNaFaixa): string =>
  [urgente.state?.name, urgente.setor].filter(Boolean).join(" · ");

type UrgenteComDestino = { id: string; project: { id: string } | null; solicitacao_status: number | null };

/** Aceita (1) ou atendida (3): o pedido já virou trabalho e o clique vai ao chamado. */
const STATUS_JA_ACEITOS: ReadonlySet<number> = new Set([1, 3]);

const isSolicitacaoAguardando = (status: number | null): boolean => status !== null && !STATUS_JA_ACEITOS.has(status);

/**
 * Para onde o clique da faixa leva: à solicitação (aceitar ou recusar) enquanto
 * ela não foi aceita; ao chamado depois disso, ou quando ele nasceu sem solicitação.
 */
export const buildDestinoNaFaixa = (urgente: UrgenteComDestino, workspaceSlug: string): string =>
  isSolicitacaoAguardando(urgente.solicitacao_status)
    ? buildLinkDaSolicitacao(workspaceSlug, { projectId: urgente.project?.id ?? "", issueId: urgente.id })
    : generateIssueDetailLink({ workspaceSlug, projectId: urgente.project?.id, issueId: urgente.id });
