import { isPrioridadeUrgente } from "@/helpers/prioridade.helper";

/**
 * O contorno do chamado no quadro, na lista e na triagem: o "cliente parado"
 * (urgente) e o devolvido à Qualidade (reaberto ou "Não atendido") enquanto
 * espera a triagem (23/11/2026). O backend decide quando é devolvido.
 */
type ChamadoComDestaque = { priority?: string | null; is_devolvido?: boolean };

export const isChamadoEmDestaque = ({ priority, is_devolvido }: ChamadoComDestaque): boolean =>
  isPrioridadeUrgente(priority) || !!is_devolvido;
