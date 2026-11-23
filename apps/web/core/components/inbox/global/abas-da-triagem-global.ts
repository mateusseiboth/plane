/**
 * Abas das Solicitações globais e a situação de cada solicitação da lista.
 *
 * A chave de cada aba é o valor que vai no filtro `status` do
 * `GET /workspaces/:slug/global-intake-issues/`: o número do status,
 * `concluido` ou `todos` (ver `apps/api-ts/src/utils/situacao-da-solicitacao.ts`).
 * A API devolve em `situacao` a etiqueta de cada item: a aceita de chamado
 * concluído aparece em Pendente com a etiqueta Concluído, até o atendimento
 * dizer se o cliente foi atendido.
 */

export type AbaDaTriagemGlobal = { chave: string; rotulo: string; cor: string };

const ABA_TODOS = "todos";

export const ABAS_DA_TRIAGEM_GLOBAL: readonly AbaDaTriagemGlobal[] = [
  { chave: ABA_TODOS, rotulo: "Todos", cor: "bg-layer-1 text-primary" },
  // Portal e ouvidoria nascem com o Atendimento, antes da triagem (status -3).
  { chave: "-3", rotulo: "No atendimento", cor: "bg-layer-1 text-primary" },
  { chave: "-2", rotulo: "Pendente", cor: "bg-yellow-100 text-yellow-800" },
  { chave: "-1", rotulo: "Recusado", cor: "bg-red-100 text-red-800" },
  { chave: "0", rotulo: "Adiado", cor: "bg-gray-100 text-gray-700" },
  { chave: "1", rotulo: "Aceito", cor: "bg-green-100 text-green-800" },
  { chave: "concluido", rotulo: "Concluído", cor: "bg-emerald-100 text-emerald-800" },
  { chave: "2", rotulo: "Duplicado", cor: "bg-blue-100 text-blue-800" },
];

type TCan = (action: string) => boolean;

/**
 * A aba que abre com a tela, pela função de quem entra. Quem tria
 * (`intake.review`, a Qualidade) tem trabalho nos Pendentes; quem só abre
 * pedidos (Atendimento) quer ver o que já foi resolvido (pedido de 16/10/2026,
 * e o número no menu conta exatamente essas). Testes de 18/11/2026.
 */
export const readAbaPadraoDaTriagemGlobal = (can: TCan): string => (can("intake.review") ? "-2" : "concluido");

const ABA_POR_CHAVE = new Map(ABAS_DA_TRIAGEM_GLOBAL.map((aba) => [aba.chave, aba]));

export const readAba = (chave: string): AbaDaTriagemGlobal | undefined => ABA_POR_CHAVE.get(chave);

/** O aviso da lista vazia: cita a aba, menos em Todos. */
export const readMensagemDaListaVazia = (chave: string): string =>
  chave === ABA_TODOS ? "Nenhuma solicitação." : `Nenhuma solicitação com status "${readAba(chave)?.rotulo ?? ""}".`;

/** A aba de uma solicitação da lista: pela `situacao` da API e, sem ela, pelo status. */
export const readAbaDaSolicitacao = (item: { situacao?: string; status: number }): AbaDaTriagemGlobal | undefined =>
  readAba(item.situacao ?? String(item.status));

/**
 * Em que aba da triagem do sistema a solicitação aparece (mesmo corte do
 * `filteredInboxIssueIds` do store): sem a aba certa no link, o detalhe de uma
 * solicitação fechada não abria a partir desta lista.
 */
const STATUS_DA_ABA_FECHADA: ReadonlySet<number> = new Set([3, -1, 2]);

export const readAbaDaTriagemDoSistema = (status: number): "open" | "closed" =>
  STATUS_DA_ABA_FECHADA.has(status) ? "closed" : "open";
