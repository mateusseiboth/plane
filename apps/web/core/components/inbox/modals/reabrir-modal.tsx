import type { TIssue } from "@plane/types";
import { ModalDeMotivo } from "@/components/inbox/modals/modal-de-motivo";
import { REGRAS_DA_REABERTURA } from "@/components/inbox/modals/regras-do-motivo";
import { formatNumeroNoSistema } from "@/helpers/numero-no-sistema.helper";
import { useProject } from "@/hooks/store/use-project";

type Props = {
  data: Partial<TIssue>;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (motivoHtml: string) => Promise<void>;
};

/** Reabrir a solicitação recusada: o motivo vai para a Qualidade e ela volta para a triagem. */
export function ReabrirModal(props: Props) {
  const { isOpen, onClose, data, onSubmit } = props;
  const { getProjectById } = useProject();
  const sistema = data.project_id ? getProjectById(data.project_id) : undefined;

  return (
    <ModalDeMotivo
      editorId={`reabrir-${data.id ?? ""}`}
      isOpen={isOpen}
      onClose={onClose}
      onSubmit={onSubmit}
      regras={REGRAS_DA_REABERTURA}
      titulo="Reabrir solicitação"
      descricao={
        <>
          <span className="font-medium text-primary">{formatNumeroNoSistema(sistema, data.sequence_id)}</span> volta
          para a triagem. A Qualidade recebe o motivo.
        </>
      }
      rotulo="Por que reabrir"
      placeholder="O que o cliente respondeu sobre a recusa"
      botao={{ texto: "Reabrir", enviando: "Reabrindo", variante: "primary" }}
    />
  );
}
