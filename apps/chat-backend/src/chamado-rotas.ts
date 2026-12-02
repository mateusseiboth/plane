/**
 * Rota interna que o api-ts chama quando um chamado é concluído ou cancelado:
 * o atendimento que originou o chamado é encerrado junto (ver `src/chamado.ts`).
 */

import { Elysia } from "elysia";
import { closeConversasDoChamado } from "@/chamado";
import { refuseServicoSemCredencial } from "@/servico-interno";

type Corpo = { grupo?: unknown; closed_by?: unknown };

const readTexto = (valor: unknown): string | null => (typeof valor === "string" && valor.trim() ? valor.trim() : null);

export const chamadoInternoModule = new Elysia().post(
  "/internal/chamados/:issueId/fechado/",
  async ({ params, headers, body, set }) => {
    const recusa = refuseServicoSemCredencial(headers, set);
    if (recusa) return recusa;
    const corpo = (body ?? {}) as Corpo;
    const encerradas = await closeConversasDoChamado({
      issueId: params.issueId,
      grupo: readTexto(corpo.grupo) ?? "",
      closedById: readTexto(corpo.closed_by),
    });
    return { encerradas };
  }
);
