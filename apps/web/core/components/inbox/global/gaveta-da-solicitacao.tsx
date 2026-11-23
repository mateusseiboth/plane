import { useState } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@plane/utils";
import { LogoSpinner } from "@/components/common/logo-spinner";
import { InboxContentRoot } from "@/components/inbox/content";
import {
  CLASSE_DO_MODO,
  readProximoModo,
  type ModoDaGaveta,
  type SolicitacaoAberta,
} from "@/components/inbox/global/modo-da-gaveta";
import { useUserPermissions } from "@/hooks/store/user";

type Props = {
  workspaceSlug: string;
  solicitacao: SolicitacaoAberta;
  onClose: () => void;
};

const ROTULO_DO_MODO: Record<ModoDaGaveta, string> = {
  lateral: "Abrir em tela cheia",
  "tela-cheia": "Voltar para a lateral",
};

const ICONE_DO_MODO: Record<ModoDaGaveta, typeof Maximize2> = {
  lateral: Maximize2,
  "tela-cheia": Minimize2,
};

/**
 * A solicitação aberta por cima da lista global, sem trocar de tela. Reaproveita
 * o modo embutido das notificações (`isNotificationEmbed`): aceitar, recusar e
 * os demais botões não redirecionam, e a seta do cabeçalho fecha a gaveta.
 */
export const GavetaDaSolicitacao = observer(function GavetaDaSolicitacao(props: Props) {
  const { workspaceSlug, solicitacao, onClose } = props;
  const [modo, setModo] = useState<ModoDaGaveta>("lateral");
  const { fetchUserProjectInfo } = useUserPermissions();

  // As ações do cabeçalho dependem da função da pessoa no sistema da solicitação.
  const { isLoading } = useSWR(`PROJECT_MEMBER_PERMISSION_INFO_${workspaceSlug}_${solicitacao.projectId}`, () =>
    fetchUserProjectInfo(workspaceSlug, solicitacao.projectId)
  );

  const IconeDoModo = ICONE_DO_MODO[modo];

  return (
    <div
      className={cn(
        "fixed top-0 right-0 z-[25] flex h-full flex-col border-l border-subtle bg-surface-1 shadow-raised-200",
        CLASSE_DO_MODO[modo]
      )}
    >
      <div className="flex flex-shrink-0 justify-end border-b border-subtle px-3 py-1">
        <button
          type="button"
          onClick={() => setModo(readProximoModo(modo))}
          aria-label={ROTULO_DO_MODO[modo]}
          title={ROTULO_DO_MODO[modo]}
          className="rounded p-1 text-tertiary hover:bg-layer-1 hover:text-secondary"
        >
          <IconeDoModo className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {isLoading ? (
          <div className="flex h-full w-full items-center justify-center">
            <LogoSpinner />
          </div>
        ) : (
          <InboxContentRoot
            setIsMobileSidebar={() => {}}
            isMobileSidebar={false}
            workspaceSlug={workspaceSlug}
            projectId={solicitacao.projectId}
            inboxIssueId={solicitacao.issueId}
            isNotificationEmbed
            embedRemoveCurrentNotification={onClose}
          />
        )}
      </div>
    </div>
  );
});
