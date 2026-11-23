/**
 * As colunas do quadro de "Todos os chamados" agrupado por etapa
 * (`group_by=state__name`, 23/11/2026). Cada sistema tem o seu id para a mesma
 * etapa ("Em Desenvolvimento"), então a coluna é o NOME e reúne os ids de
 * todos os sistemas. A ordem é a das etapas (menor `sequence` de cada nome),
 * o que põe a Triagem primeiro.
 */
import prisma from "@db";

export const findEtapasDoQuadro = async (projectIds: string[]): Promise<Map<string, string[]>> => {
  const estados = await prisma.state.findMany({
    where: { projectId: { in: projectIds }, deletedAt: null },
    select: { id: true, name: true, sequence: true },
    orderBy: [{ sequence: "asc" }, { name: "asc" }],
  });
  return estados.reduce((etapas, estado) => {
    etapas.set(estado.name, [...(etapas.get(estado.name) ?? []), estado.id]);
    return etapas;
  }, new Map<string, string[]>());
};
