// Notification helpers (D3).

import prisma from "@db";
import { publishRealtime } from "@utils/realtime";

/**
 * Notify all Quality-team members of a project that a new intake was opened.
 * Quality membership = legacy role level 8 OR a workflowRole keyed "qualidade".
 * The actor (creator) is never notified about their own intake.
 */
export async function notifyQualityOfIntake(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  /** `null` quando a abertura veio do portal do cliente: não há ator do time. */
  actorId: string | null;
  issueName: string;
  /** Cliente parado (urgente) muda o título: é o que a Qualidade precisa ver primeiro. */
  priority?: string | null;
}): Promise<void> {
  const receivers = (await findQualidadeDoProjeto(opts.projectId)).filter((id) => id !== opts.actorId);
  const urgente = opts.priority === "urgent";

  if (!receivers.length) return;

  avisarSino(opts.workspaceId, receivers);
  await prisma.notification.createMany({
    data: receivers.map((receiverId) => ({
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId,
      actorId: opts.actorId,
      title: urgente ? "Cliente parado: nova solicitação" : "Nova solicitação",
      message: opts.issueName,
      entity: "intake",
      entityId: opts.issueId,
      data: { type: "intake_opened", urgente },
      triggered: "intake",
    })),
  });
}

/** O aviso de cada caminho que devolve a solicitação para a triagem. */
export const AVISOS_DE_RETORNO_A_TRIAGEM = {
  /** O atendimento disse que o cliente NÃO foi atendido depois da conclusão. */
  nao_atendido: { title: "Não atendida: voltou para a triagem", type: "intake_not_fulfilled" },
  /** O cliente não aceitou a recusa e o atendimento reabriu. */
  reaberta: { title: "Solicitação reaberta: voltou para a triagem", type: "intake_reopened" },
} as const;

export type RetornoATriagem = keyof typeof AVISOS_DE_RETORNO_A_TRIAGEM;

/**
 * A solicitação voltou para a triagem (não atendida ou reaberta): a Qualidade do
 * projeto precisa ver o motivo.
 */
export async function notifyQualidadeDoRetorno(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  issueName: string;
  motivo: string;
  retorno: RetornoATriagem;
}): Promise<void> {
  const aviso = AVISOS_DE_RETORNO_A_TRIAGEM[opts.retorno];
  const receivers = (await findQualidadeDoProjeto(opts.projectId)).filter((id) => id !== opts.actorId);
  if (!receivers.length) return;
  avisarSino(opts.workspaceId, receivers);
  await prisma.notification.createMany({
    data: receivers.map((receiverId) => ({
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId,
      actorId: opts.actorId,
      title: aviso.title,
      message: `${opts.issueName}: ${opts.motivo}`.slice(0, 200),
      entity: "intake",
      entityId: opts.issueId,
      data: { type: aviso.type },
      triggered: "intake",
    })),
  });
}

/**
 * Pedido que nasceu com o Atendimento (portal, ouvidoria): quem é do setor
 * Atendimento no projeto fica sabendo. A Qualidade só é avisada quando o
 * Atendimento encaminhar para a triagem.
 */
export async function notifyAtendimentoDeNovaSolicitacao(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string | null;
  issueName: string;
}): Promise<void> {
  const receivers = (await findSetorDoProjeto(opts.projectId, "atendimento")).filter((id) => id !== opts.actorId);
  if (!receivers.length) return;
  avisarSino(opts.workspaceId, receivers);
  await prisma.notification.createMany({
    data: receivers.map((receiverId) => ({
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId,
      actorId: opts.actorId,
      title: "Nova solicitação no atendimento",
      message: opts.issueName,
      entity: "intake",
      entityId: opts.issueId,
      data: { type: "intake_in_service" },
      triggered: "intake",
    })),
  });
}

/** A solicitação foi atribuída a um atendente (ouvidoria): só ele é avisado. */
export async function notifyAtendenteDaSolicitacao(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  receiverId: string;
  issueName: string;
}): Promise<void> {
  if (opts.receiverId === opts.actorId) return;
  await prisma.notification.create({
    data: {
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId: opts.receiverId,
      actorId: opts.actorId,
      title: "Nova solicitação no atendimento",
      message: opts.issueName,
      entity: "intake",
      entityId: opts.issueId,
      data: { type: "intake_in_service" },
      triggered: "intake",
    },
  });
  avisarSino(opts.workspaceId, [opts.receiverId]);
}

/** Quem é de um setor no projeto, pela chave da função (permissao-estrutural: escolhe QUEM é avisado). */
async function findSetorDoProjeto(projectId: string, chave: string): Promise<string[]> {
  const members = await prisma.projectMember.findMany({
    where: { projectId, isActive: true, deletedAt: null, workflowRole: { key: chave } },
    select: { memberId: true },
  });
  return members.map((m) => m.memberId);
}

/** Quem é do setor Qualidade no projeto: nível 8 legado ou função de chave "qualidade". */
async function findQualidadeDoProjeto(projectId: string): Promise<string[]> {
  const members = await prisma.projectMember.findMany({
    where: { projectId, isActive: true, deletedAt: null },
    include: { workflowRole: { select: { key: true, level: true } } },
  });
  return (
    members
      // permissao-estrutural: escolhe QUEM é avisado (o setor Qualidade), não quem pode agir.
      .filter((m) => m.workflowRole?.key === "qualidade" || m.workflowRole?.level === 8 || m.role === 8)
      .map((m) => m.memberId)
  );
}

/**
 * Avisa quem trabalha no chamado que o CLIENTE mexeu nele pelo portal:
 * respondeu, reabriu ou encerrou.
 *
 * Vai para os responsáveis ativos. Chamado sem responsável (ainda na triagem,
 * por exemplo) avisa a Qualidade do projeto, que é quem cuida da entrada: o
 * recado do cliente não pode cair no vazio.
 */
export async function notifyInteracaoDoCliente(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  title: string;
  message: string;
  tipo: string;
}): Promise<void> {
  const responsaveis = await prisma.issueAssignee.findMany({
    where: { issueId: opts.issueId, deletedAt: null, assignee: { isActive: true, deletedAt: null } },
    select: { assigneeId: true },
  });
  const receivers = responsaveis.length
    ? [...new Set(responsaveis.map((r) => r.assigneeId))]
    : await findQualidadeDoProjeto(opts.projectId);
  if (!receivers.length) return;

  await prisma.notification.createMany({
    data: receivers.map((receiverId) => ({
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId,
      actorId: null,
      title: opts.title,
      message: opts.message.slice(0, 200),
      entity: "issue",
      entityId: opts.issueId,
      data: { type: "portal_cliente", tipo: opts.tipo },
      triggered: "comment",
    })),
  });
  avisarSino(opts.workspaceId, receivers);
}

/**
 * Avisa quem precisa agir quando o chamado muda de etapa.
 *
 * O quadro só conta a história para quem está olhando: o TI mandava para Em
 * Teste e a Qualidade não ficava sabendo; a Qualidade devolvia com erro e o
 * desenvolvedor descobria por acaso.
 *
 * Quem é avisado:
 *
 *   1. os RESPONSÁVEIS do chamado — quem está com ele precisa saber que andou;
 *   2. se nenhum responsável for do setor que trabalha na etapa de destino, o
 *      setor inteiro, para o chamado não ficar parado esperando alguém reparar.
 *
 * O setor dono de uma etapa não é cravado aqui: é lido das transições
 * configuradas em Funções — dono é quem tem permissão de SAIR daquela etapa.
 * Só a Qualidade sai de "Em Teste"; só o TI sai de "Em Desenvolvimento". Assim
 * mexer nas regras pela tela muda o destinatário junto, sem tocar no código.
 */
export async function notifyStateChange(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  issueName: string;
  fromState: string;
  toState: string;
}): Promise<void> {
  if (opts.fromState === opts.toState) return;

  const donos = await prisma.roleStateTransition.findMany({
    where: { workspaceId: opts.workspaceId, allowed: true, fromStateName: opts.toState },
    select: { roleId: true },
  });
  const idsDosDonos = new Set(donos.map((d) => d.roleId));

  const membros = await prisma.projectMember.findMany({
    where: { projectId: opts.projectId, isActive: true, deletedAt: null },
    select: { memberId: true, workflowRoleId: true },
  });
  const doSetorDaEtapa = new Set(
    membros.filter((m) => m.workflowRoleId && idsDosDonos.has(m.workflowRoleId)).map((m) => m.memberId)
  );

  const responsaveis = (
    await prisma.issueAssignee.findMany({
      where: { issueId: opts.issueId, deletedAt: null },
      select: { assigneeId: true },
    })
  ).map((a) => a.assigneeId);

  const destinatarios = new Set(responsaveis);
  const algumResponsavelDoSetor = responsaveis.some((id) => doSetorDaEtapa.has(id));
  if (!algumResponsavelDoSetor) for (const id of doSetorDaEtapa) destinatarios.add(id);
  destinatarios.delete(opts.actorId);
  if (!destinatarios.size) return;

  // Conta desativada não recebe aviso. A migração deixou contatos externos como
  // responsáveis de chamados antigos: sem este filtro, gente que nem entra no
  // sistema acumulava notificação de trabalho alheio.
  const ativos = await prisma.user.findMany({
    where: { id: { in: [...destinatarios] }, isActive: true, deletedAt: null },
    select: { id: true },
  });
  if (!ativos.length) return;

  avisarSino(
    opts.workspaceId,
    ativos.map((a) => a.id)
  );
  await prisma.notification.createMany({
    data: ativos.map(({ id: receiverId }) => ({
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId,
      actorId: opts.actorId,
      title: `${opts.fromState} → ${opts.toState}`,
      message: opts.issueName,
      entity: "issue",
      entityId: opts.issueId,
      data: { type: "state_changed", from: opts.fromState, to: opts.toState },
      triggered: "state",
    })),
  });
}

/**
 * Avisa quem abriu a solicitação que ela foi recusada, com o motivo: é o que o
 * atendimento repassa ao cliente.
 */
export async function notifyRecusaDaSolicitacao(opts: {
  workspaceId: string;
  projectId: string;
  issueId: string;
  actorId: string;
  receiverId: string;
  issueName: string;
  motivo: string;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      workspaceId: opts.workspaceId,
      projectId: opts.projectId,
      issueId: opts.issueId,
      receiverId: opts.receiverId,
      actorId: opts.actorId,
      title: "Solicitação recusada",
      message: `${opts.issueName}: ${opts.motivo}`.slice(0, 200),
      entity: "intake",
      entityId: opts.issueId,
      data: { type: "intake_declined" },
      triggered: "intake",
    },
  });
  avisarSino(opts.workspaceId, [opts.receiverId]);
}

/**
 * Avisa no sino todo membro ativo do espaço que um recado saiu no mural.
 *
 * O sino nasceu para chamado e solicitação: a notificação do mural vai com
 * `entity: "mural"` e o id do recado em `entityId`, sem projeto nem chamado. A
 * tela abre o recado por aí. Quem publicou não é avisado do próprio recado.
 */
export async function notifyMuralPublished(opts: {
  workspaceId: string;
  recadoId: string;
  actorId: string;
  title: string;
}): Promise<void> {
  const membros = await prisma.workspaceMember.findMany({
    where: {
      workspaceId: opts.workspaceId,
      isActive: true,
      deletedAt: null,
      memberId: { not: opts.actorId },
      member: { isActive: true, deletedAt: null, isBotUser: false },
    },
    select: { memberId: true },
  });
  const receivers = membros.map((m) => m.memberId);
  if (!receivers.length) return;

  await prisma.notification.createMany({
    data: receivers.map((receiverId) => ({
      workspaceId: opts.workspaceId,
      receiverId,
      actorId: opts.actorId,
      title: "Novo recado no mural",
      message: opts.title,
      entity: "mural",
      entityId: opts.recadoId,
      data: { type: "mural_published" },
      triggered: "mural",
    })),
  });
  avisarSino(opts.workspaceId, receivers);
}

/**
 * Acende o sino na hora.
 *
 * Gravar a notificação não bastava: a tela só a mostrava no próximo
 * recarregamento, e o atendimento inteiro parecia não avisar nada. O
 * barramento é por espaço de trabalho, então o `receiver` vai no evento e cada
 * navegador ignora o que não é dele.
 */
function avisarSino(workspaceId: string, receivers: string[]): void {
  for (const receiver of receivers) {
    publishRealtime(workspaceId, { entity: "notification", action: "create", receiver });
  }
}
