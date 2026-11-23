/**
 * A entidade que o chamado mostra. A lista compartilhada (`useEntities`) traz
 * só as ATIVAS; a do chamado pode estar inativa, e aí vale a que veio com ele.
 * Buscar a lista de novo até achar a inativa deixava a tela num laço infinito
 * de pedidos (23/11/2026).
 */
type EntidadeComId = { id: string };

type ChamadoComEntidade<E> = { entity_id?: string | null; entity?: E | null };

export const readEntidadeDoChamado = <E extends EntidadeComId>(
  entidades: E[] | undefined,
  chamado: ChamadoComEntidade<E>
): E | null => {
  if (!chamado.entity_id) return null;
  return entidades?.find((entidade) => entidade.id === chamado.entity_id) ?? chamado.entity ?? null;
};
