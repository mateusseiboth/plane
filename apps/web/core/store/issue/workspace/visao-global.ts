/**
 * Filtros e agrupamento das visões de "Todos os chamados" (23/11/2026).
 */
import type { IIssueDisplayFilterOptions, TWorkItemFilterExpression } from "@plane/types";

type FiltrosDaVisao = {
  isVisaoEstatica: boolean;
  daVisaoSalva: TWorkItemFilterExpression | undefined;
  atual: TWorkItemFilterExpression | undefined;
};

/**
 * Visão estática ("Todos os chamados") não tem filtro gravado: vale o que a
 * barra já aplicou (o modelo do setor é reaplicado ao abrir a tela, antes de a
 * visão terminar de carregar). Zerar aqui fazia a busca sair sem filtro, com
 * os chips na tela.
 */
export const readRichFiltersDaVisao = ({ isVisaoEstatica, daVisaoSalva, atual }: FiltrosDaVisao) =>
  isVisaoEstatica ? atual : daVisaoSalva;

type Agrupamento = Pick<IIssueDisplayFilterOptions, "group_by" | "sub_group_by">;

/** O agrupamento por grupo de estado, que misturava as etapas, vira o por etapa. */
const AGRUPAMENTO_SUBSTITUIDO: Record<string, IIssueDisplayFilterOptions["group_by"]> = {
  "state_detail.group": "state_detail.name",
};

const readSubstituto = (valor: IIssueDisplayFilterOptions["group_by"] | undefined) =>
  valor ? (AGRUPAMENTO_SUBSTITUIDO[valor] ?? valor) : valor;

export const readAgrupamentoDaVisaoGlobal = <A extends Agrupamento>(filtros: A): A => ({
  ...filtros,
  group_by: readSubstituto(filtros.group_by),
  sub_group_by: readSubstituto(filtros.sub_group_by),
});
