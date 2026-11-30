/**
 * O endereço de uma solicitação: a Triagem global com a gaveta aberta. A lista
 * da triagem do sistema não traz todas as situações (a do portal e da ouvidoria
 * nasce "No atendimento"), e por ela abria a primeira da lista no lugar da certa.
 */
import { describe, expect, it } from "bun:test";
import {
  buildLinkDaSolicitacao,
  buildLinkDaTriagemGlobal,
  readSolicitacaoDoLink,
} from "@/components/inbox/global/link-da-solicitacao";

const solicitacao = { projectId: "p1", issueId: "i1" };

describe("buildLinkDaSolicitacao", () => {
  it("abre a solicitação na triagem global", () => {
    expect(buildLinkDaSolicitacao("quality", solicitacao)).toBe("/quality/global-intake/?projectId=p1&inboxIssueId=i1");
  });
});

describe("buildLinkDaTriagemGlobal", () => {
  it("a lista, sem solicitação aberta", () => {
    expect(buildLinkDaTriagemGlobal("quality")).toBe("/quality/global-intake/");
  });
});

describe("readSolicitacaoDoLink", () => {
  const read = (link: string) => readSolicitacaoDoLink(new URL(link, "http://plane.local").searchParams);

  it("lê de volta a solicitação do link", () => {
    expect(read(buildLinkDaSolicitacao("quality", solicitacao))).toEqual(solicitacao);
  });

  it("link antigo, com a aba, abre a mesma solicitação", () => {
    expect(read("/quality/global-intake/?projectId=p1&inboxIssueId=i1&currentTab=open")).toEqual(solicitacao);
  });

  it("só o sistema, ou só o chamado, não abre solicitação", () => {
    expect(read("/quality/global-intake/?projectId=p1")).toBeNull();
    expect(read("/quality/global-intake/?inboxIssueId=i1")).toBeNull();
    expect(read("/quality/global-intake/")).toBeNull();
  });
});
