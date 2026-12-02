/**
 * Quem ainda enxerga a conversa, pela matriz de ações: a mesma regra da lista
 * decide se o socket pode abrir a conversa e se quem transferiu continua ligado
 * a ela.
 */
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import prisma from "@db";
import { isSessaoVisivelPara } from "@/acesso-a-sessao";
import { CHAT_ACTION } from "@/permissoes";
import {
  cleanWorkspace,
  createPessoaComAcoes,
  criarWorkspacePlane,
  limparWorkspacePlane,
  uniqueWorkspace,
} from "@tests/helpers/harness";

const slug = uniqueWorkspace("wsvisivel");
let soAtende: string;
let veTodas: string;

const buildSessao = (dados: { status: string; assignedAttendantId: string | null }) => ({
  id: crypto.randomUUID(),
  workspaceId: slug,
  ...dados,
});

beforeAll(async () => {
  await criarWorkspacePlane(slug);
  soAtende = (await createPessoaComAcoes(slug, [CHAT_ACTION.ATENDER])).id;
  veTodas = (await createPessoaComAcoes(slug, [CHAT_ACTION.ATENDER, CHAT_ACTION.VER_TODAS])).id;
});

afterAll(async () => {
  await cleanWorkspace(slug);
  await limparWorkspacePlane(slug);
  await prisma.$disconnect();
});

describe("isSessaoVisivelPara", () => {
  it("o atendente enxerga a própria conversa", async () => {
    expect(await isSessaoVisivelPara(soAtende, buildSessao({ status: "active", assignedAttendantId: soAtende }))).toBe(
      true
    );
  });

  it("transferida para outra pessoa, quem só atende deixa de enxergar", async () => {
    const transferida = buildSessao({ status: "active", assignedAttendantId: crypto.randomUUID() });
    expect(await isSessaoVisivelPara(soAtende, transferida)).toBe(false);
  });

  it("quem vê todas continua enxergando a conversa que transferiu", async () => {
    const transferida = buildSessao({ status: "active", assignedAttendantId: crypto.randomUUID() });
    expect(await isSessaoVisivelPara(veTodas, transferida)).toBe(true);
  });

  it("fila sem chat.ver_fila não se abre", async () => {
    expect(await isSessaoVisivelPara(veTodas, buildSessao({ status: "queued", assignedAttendantId: null }))).toBe(
      false
    );
  });
});
