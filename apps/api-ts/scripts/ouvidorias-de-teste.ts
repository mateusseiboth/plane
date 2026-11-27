/**
 * Ouvidorias fictícias para a equipe testar o fluxo em homologação: ler,
 * abrir a solicitação e acompanhar o processo. Puro: o `seed-ouvidorias.ts`
 * grava o que sai daqui.
 */
import type { Prisma } from "@prisma/client";
import { OUVIDORIA_KIND, onlyDigitos, type OuvidoriaKind } from "@modules/ouvidoria/ouvidoria.rules";

/** Prefixo do protocolo: é por ele que o seed reconhece o que já gravou. */
export const PROTOCOLO_DE_TESTE = "TESTE-OUV-";

type Modelo = { kind: OuvidoriaKind; name: string; phone: string; message: string; lida?: boolean };

const MODELOS: Modelo[] = [
  {
    kind: OUVIDORIA_KIND.RECLAMACAO,
    name: "Ana Paula Ribeiro",
    phone: "(67) 99812-4410",
    message:
      "Abri um chamado sobre a emissão da guia de IPTU há duas semanas e até agora ninguém retornou. O contribuinte está cobrando a prefeitura todos os dias.",
  },
  {
    kind: OUVIDORIA_KIND.SUGESTAO,
    name: "Marcos Vinícius Teixeira",
    phone: "(67) 99631-2207",
    message:
      "Seria muito útil poder exportar o relatório de arrecadação direto para planilha, sem precisar gerar o PDF e copiar os valores.",
  },
  {
    kind: OUVIDORIA_KIND.RECLAMACAO,
    name: "Juliana Ferreira Lopes",
    phone: "(67) 98407-1193",
    message:
      "O técnico que veio na visita foi muito atencioso, mas a atualização da folha de pagamento deixou o cálculo das férias errado para três servidores.",
  },
  {
    kind: OUVIDORIA_KIND.SUGESTAO,
    name: "Roberto Carlos Nunes",
    phone: "(67) 99245-8870",
    message:
      "Gostaria de sugerir um treinamento on-line sobre o módulo de empenhos para os novos servidores da contabilidade.",
    lida: true,
  },
  {
    kind: OUVIDORIA_KIND.RECLAMACAO,
    name: "Fernanda Alves Moreira",
    phone: "(67) 99178-3302",
    message:
      "O atendimento pelo WhatsApp demorou mais de uma hora para responder ontem à tarde. Precisávamos fechar o balancete no mesmo dia.",
  },
  {
    kind: OUVIDORIA_KIND.SUGESTAO,
    name: "Eduardo Santos Pereira",
    phone: "(67) 98822-5561",
    message:
      "O portal da transparência poderia mostrar os contratos por secretaria, com filtro por ano. Os munícipes pedem isso com frequência.",
  },
  {
    kind: OUVIDORIA_KIND.RECLAMACAO,
    name: "Patrícia Gomes da Silva",
    phone: "(67) 99504-6619",
    message:
      "A nota fiscal eletrônica fica sem retorno da prefeitura desde a última atualização. Já reiniciamos o computador e o problema continua.",
    lida: true,
  },
  {
    kind: OUVIDORIA_KIND.SUGESTAO,
    name: "Luiz Henrique Barbosa",
    phone: "(67) 99367-0042",
    message:
      "Seria bom receber um aviso por e-mail quando o chamado mudar de etapa, assim não precisamos ligar para saber o andamento.",
  },
  {
    kind: OUVIDORIA_KIND.RECLAMACAO,
    name: "Cláudia Regina Souza",
    phone: "(67) 98113-7725",
    message:
      "Fomos cobrados por um serviço de implantação que já estava no contrato. Peço que o setor responsável verifique e retorne.",
  },
  {
    kind: OUVIDORIA_KIND.SUGESTAO,
    name: "Thiago Martins Rocha",
    phone: "(67) 99690-3318",
    message:
      "O cadastro de servidores poderia avisar quando o CPF já existe em outra lotação, para evitar o cadastro duplicado.",
  },
];

const HORA = 3_600_000;
/** Intervalo entre uma chegada e a seguinte, para a lista não sair toda no mesmo minuto. */
const INTERVALO = 7 * HORA;

type Entrada = {
  workspaceId: string;
  entidades: { id: string; cnpj: string | null }[];
  /** Quem aparece como leitor das que já saem lidas. Sem ele, todas ficam sem leitura. */
  leitorId: string | null;
  agora: Date;
};

const buildProtocolo = (indice: number) => `${PROTOCOLO_DE_TESTE}${String(indice + 1).padStart(2, "0")}`;

export function buildOuvidoriasDeTeste({
  workspaceId,
  entidades,
  leitorId,
  agora,
}: Entrada): Prisma.OuvidoriaUncheckedCreateInput[] {
  if (!entidades.length) return [];

  return MODELOS.map((modelo, indice) => {
    const entidade = entidades[indice % entidades.length]!;
    const createdAt = new Date(agora.getTime() - (indice + 1) * INTERVALO);
    const lida = !!modelo.lida && !!leitorId;
    return {
      workspaceId,
      kind: modelo.kind,
      entityId: entidade.id,
      cnpj: onlyDigitos(entidade.cnpj),
      name: modelo.name,
      phone: modelo.phone,
      message: modelo.message,
      protocol: buildProtocolo(indice),
      createdAt,
      readAt: lida ? new Date(createdAt.getTime() + HORA) : null,
      readById: lida ? leitorId : null,
    };
  });
}
