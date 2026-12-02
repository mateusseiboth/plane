/**
 * Autenticação das rotas internas (`/internal/*`), que só o api-ts chama: o
 * segredo `CHAT_SERVICE_TOKEN` é compartilhado pelos dois processos e viaja no
 * cabeçalho `X-Service-Token`.
 *
 * Sem o segredo configurado a rota fica DESLIGADA (503): token vazio nunca vale
 * como token.
 */

import { timingSafeEqual } from "crypto";

export const SERVICE_TOKEN_HEADER = "x-service-token";

export function isServiceTokenValid(recebido: string | undefined, esperado: string | undefined): boolean {
  if (!recebido || !esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

type Set = { status?: number | string };
export type Recusa = { detail: string };

/** A recusa do pedido (e o status em `set`), ou nulo quando o serviço se identificou. */
export function refuseServicoSemCredencial(headers: Record<string, string | undefined>, set: Set): Recusa | null {
  const esperado = process.env.CHAT_SERVICE_TOKEN?.trim();
  if (!esperado) {
    set.status = 503;
    return { detail: "Integração de serviço não configurada." };
  }
  if (isServiceTokenValid(headers[SERVICE_TOKEN_HEADER], esperado)) return null;
  set.status = 401;
  return { detail: "Credencial de serviço inválida." };
}
