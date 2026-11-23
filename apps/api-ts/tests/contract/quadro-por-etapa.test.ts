/**
 * `GET /workspaces/:slug/issues/?group_by=state__name`: o quadro de "Todos os
 * chamados" com uma coluna por ETAPA (23/11/2026). Agrupado por grupo de
 * estado, Em Análise, Em Desenvolvimento e Em Teste se misturavam em "Em
 * andamento", e a Triagem não tinha coluna. Cada sistema tem o seu id para a
 * mesma etapa, então a coluna é o NOME: junta os chamados de todos os sistemas.
 */
import { beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { cleanDb } from "@tests/helpers/setup";
import {
  apiClient,
  createApiToken,
  createIssue,
  createProject,
  createState,
  createUser,
  createWorkspace,
} from "@tests/helpers/factory";

type Grupo = { results: { id: string }[]; total_results: number };
type Agrupado = { total_count: number; results: Record<string, Grupo> };

let api: ReturnType<typeof apiClient>;
let wsSlug: string;
let triagemA: string;
let triagemB: string;
let devA: string;
let devB: string;
let concluidoA: string;

const readQuadro = async (filtros?: Record<string, string>) => {
  const filters = filtros ? `&filters=${encodeURIComponent(JSON.stringify(filtros))}` : "";
  const res = await api.get(`/workspaces/${wsSlug}/issues/?group_by=state__name&per_page=50${filters}`);
  expect(res.status).toBe(200);
  return (await res.json()) as Agrupado;
};

const readIds = (grupo?: Grupo) => (grupo?.results ?? []).map((r) => r.id).toSorted();

beforeAll(async () => {
  await cleanDb();
  const dono = await createUser();
  api = apiClient((await createApiToken(dono.id)).token);
  const ws = await createWorkspace(dono.id);
  wsSlug = ws.slug;
  const [sistemaA, sistemaB] = [await createProject(ws.id, dono.id), await createProject(ws.id, dono.id)];
  const etapas = async (projectId: string) => ({
    triagem: await createState(projectId, ws.id, { name: "Triagem", group: "triage", sequence: 5000, isTriage: true }),
    dev: await createState(projectId, ws.id, { name: "Em Desenvolvimento", group: "started", sequence: 50000 }),
    concluido: await prisma.state.findFirstOrThrow({ where: { projectId, group: "completed" } }),
  });
  const [a, b] = [await etapas(sistemaA.id), await etapas(sistemaB.id)];
  triagemA = (await createIssue(sistemaA.id, ws.id, { stateId: a.triagem.id })).id;
  triagemB = (await createIssue(sistemaB.id, ws.id, { stateId: b.triagem.id })).id;
  devA = (await createIssue(sistemaA.id, ws.id, { stateId: a.dev.id })).id;
  devB = (await createIssue(sistemaB.id, ws.id, { stateId: b.dev.id })).id;
  concluidoA = (await createIssue(sistemaA.id, ws.id, { stateId: a.concluido.id })).id;
});

describe("quadro de Todos os chamados por etapa", () => {
  it("cada etapa é uma coluna, com os chamados de todos os sistemas", async () => {
    const quadro = await readQuadro();
    expect(readIds(quadro.results.Triagem)).toEqual([triagemA, triagemB].toSorted());
    expect(readIds(quadro.results["Em Desenvolvimento"])).toEqual([devA, devB].toSorted());
    expect(readIds(quadro.results.Done)).toEqual([concluidoA]);
    expect(quadro.total_count).toBe(5);
  });

  it("as colunas seguem a ordem das etapas, com a Triagem primeiro", async () => {
    const quadro = await readQuadro();
    expect(Object.keys(quadro.results)).toEqual([
      "Triagem",
      "Backlog",
      "Todo",
      "In Progress",
      "Em Desenvolvimento",
      "Done",
      "Cancelled",
    ]);
  });

  it("o filtro de estado continua valendo dentro de cada coluna", async () => {
    const estado = await prisma.state.findFirstOrThrow({ where: { name: "Em Desenvolvimento" } });
    const quadro = await readQuadro({ state_id__exact: estado.id });
    expect(readIds(quadro.results["Em Desenvolvimento"])).toEqual([devA, devB].toSorted());
    expect(quadro.results.Triagem.total_results).toBe(0);
    expect(quadro.total_count).toBe(2);
  });
});
