/**
 * O que acompanha a mudança de etapa de um chamado, venha ela do quadro, da
 * triagem, da edição em massa ou do portal: a solicitação de origem anda junto
 * (`@utils/atendimento-da-solicitacao`) e, quando o chamado fecha, o
 * atendimento que o abriu é encerrado (`@utils/conversa-do-chamado`).
 *
 * Um ponto só, para que um caminho novo de mudar etapa não esqueça um dos dois.
 */

import { acompanharSolicitacao } from "@utils/atendimento-da-solicitacao";
import { sendChamadoFechadoAoChat } from "@utils/conversa-do-chamado";

export type EtapaAlterada = Parameters<typeof acompanharSolicitacao>[0];

export async function onEtapaDoChamadoAlterada(entrada: EtapaAlterada): Promise<void> {
  // O aviso ao chat nunca lança; a solicitação mantém o comportamento de antes.
  await sendChamadoFechadoAoChat(entrada);
  await acompanharSolicitacao(entrada);
}
