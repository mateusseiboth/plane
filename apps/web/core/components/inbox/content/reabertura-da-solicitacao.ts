/**
 * Reabrir a solicitação recusada: o cliente não aceitou a recusa e ela volta
 * para a triagem com o motivo. Reabre quem diz se a solicitação foi atendida
 * (quem abriu, o Atendimento ou quem tria). Mesma regra do servidor:
 * `apps/api-ts/src/modules/solicitacao/reabertura-da-solicitacao.rules.ts`.
 */
const STATUS_RECUSADA = -1;

type TReabertura = {
  status: number | undefined;
  isQuemAbriu: boolean;
  can: (acao: string) => boolean;
};

export const isReaberturaPermitida = ({ status, isQuemAbriu, can }: TReabertura): boolean =>
  status === STATUS_RECUSADA && (isQuemAbriu || can("intake.create") || can("intake.review"));
