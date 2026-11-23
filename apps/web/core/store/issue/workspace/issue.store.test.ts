/**
 * "Todos os chamados" (23/11/2026): ao abrir a tela, o modelo do setor é
 * reaplicado enquanto a primeira busca ainda está no ar. As opções de paginação
 * só eram gravadas quando a resposta chegava, então a mudança de filtro não
 * refazia a busca e a lista ficava sem filtro, com os chips na tela.
 */
import { describe, expect, it } from "bun:test";
import "@/lib/store-context";
import { WorkspaceIssues } from "@/store/issue/workspace/issue.store";

const OPCOES = { canGroup: true, perPageCount: 30 };

const buildStore = () => {
  const filtrosPedidos: string[] = [];
  let filtroAtual = "{}";
  const filterStore = {
    getFilterParams: () => ({ filters: filtroAtual }),
  };
  const store = new WorkspaceIssues({} as never, filterStore as never);
  (store as any).workspaceService = {
    // Nunca responde: é a busca que ainda está no ar.
    getViewIssues: (_slug: string, params: { filters: string }) => {
      filtrosPedidos.push(params.filters);
      return new Promise(() => {});
    },
  };
  return { store, filtrosPedidos, setFiltro: (filtro: string) => (filtroAtual = filtro) };
};

describe("WorkspaceIssues: filtro que muda com a busca no ar", () => {
  it("refaz a busca com o filtro novo", () => {
    const { store, filtrosPedidos, setFiltro } = buildStore();
    void store.fetchIssues("quality", "all-issues", "init-loader", OPCOES);
    setFiltro('{"state_id__in":"a"}');
    void store.fetchIssuesWithExistingPagination("quality", "all-issues", "mutation");
    expect(filtrosPedidos).toEqual(["{}", '{"state_id__in":"a"}']);
  });
});
