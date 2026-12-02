/**
 * Fechar o chamado encerra o atendimento que o abriu.
 *
 * O chamado pode nascer de uma conversa do chat ou de uma ligação; quando ele
 * é concluído ou cancelado, a conversa não pode ficar esquecida aberta na
 * caixa do atendimento. Quem encerra é o chat (mensagem ao cliente, WS,
 * pesquisa de satisfação), então aqui só se avisa pela rota interna, com o
 * segredo de serviço. Qual conversa é do chamado também é o chat que sabe.
 *
 * O aviso nunca lança: o chamado já mudou de etapa quando ele sai, e o chat
 * fora do ar não pode desfazer isso.
 */

import { CHAT_INTERNAL_URL } from "@modules/chat-chamado/anexos";
import { readServiceToken, SERVICE_TOKEN_HEADER } from "@utils/servico-interno";

const TIMEOUT_MS = 5_000;

/** Grupos de etapa que fecham o chamado. */
export const GRUPOS_QUE_FECHAM: ReadonlySet<string> = new Set(["completed", "cancelled"]);

export type ChamadoQueMudouDeEtapa = {
  issueId: string;
  /** Grupo da etapa em que o chamado entrou. */
  grupo: string;
  /** `null` quando quem mexeu foi o cliente, pelo portal. */
  autorId: string | null;
};

type Opcoes = { chatUrl?: string; token?: string | undefined; buscar?: typeof fetch };

export async function sendChamadoFechadoAoChat(
  { issueId, grupo, autorId }: ChamadoQueMudouDeEtapa,
  opcoes: Opcoes = {}
): Promise<void> {
  const { chatUrl = CHAT_INTERNAL_URL, token = readServiceToken(), buscar = fetch } = opcoes;
  if (!token || !GRUPOS_QUE_FECHAM.has(grupo)) return;

  await buscar(`${chatUrl}/internal/chamados/${encodeURIComponent(issueId)}/fechado/`, {
    method: "POST",
    headers: { "content-type": "application/json", [SERVICE_TOKEN_HEADER]: token },
    body: JSON.stringify({ grupo, closed_by: autorId }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch((e) => console.error("[sendChamadoFechadoAoChat]", e));
}
