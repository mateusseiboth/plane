/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

"use client";

import { useState, type ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { ArrowLeft, Megaphone } from "lucide-react";
import { cn } from "@plane/utils";
import { AbaConfiguracao } from "@/components/chat/disparo/aba-configuracao";
import { AbaEnviar } from "@/components/chat/disparo/aba-enviar";
import { AbaFilaZapi } from "@/components/chat/disparo/aba-fila-zapi";
import { AbaHistorico } from "@/components/chat/disparo/aba-historico";
import { AbaMensagens } from "@/components/chat/disparo/aba-mensagens";
import { ABAS_DO_DISPARO, ACAO_DO_DISPARO, type AbaDoDisparo } from "@/components/chat/disparo/disparo-helpers";
import { useChatConfig } from "@/components/chat/disparo/use-disparo";
import { useMyWorkspaceActions } from "@/hooks/use-workflow-role";

type Contexto = {
  slug: string;
  apiUrl: string;
  mensagemId: string;
  execucaoId: string | null;
  setMensagemId: (id: string) => void;
  setExecucaoId: (id: string | null) => void;
  goTo: (aba: AbaDoDisparo) => void;
};

/** Uma entrada por aba: aba nova = uma linha aqui. */
const CONTEUDO_DA_ABA: Record<AbaDoDisparo, (c: Contexto) => ReactNode> = {
  mensagens: (c) => (
    <AbaMensagens
      slug={c.slug}
      apiUrl={c.apiUrl}
      onEnviar={(id) => {
        c.setMensagemId(id);
        c.goTo("enviar");
      }}
      onHistorico={(id) => {
        c.setMensagemId(id);
        c.setExecucaoId(null);
        c.goTo("historico");
      }}
    />
  ),
  enviar: (c) => (
    <AbaEnviar
      slug={c.slug}
      apiUrl={c.apiUrl}
      mensagemId={c.mensagemId}
      onMensagemChange={c.setMensagemId}
      onEnviado={(id) => {
        c.setExecucaoId(id);
        c.goTo("historico");
      }}
    />
  ),
  historico: (c) => (
    <AbaHistorico
      slug={c.slug}
      apiUrl={c.apiUrl}
      mensagemId={c.mensagemId}
      execucaoId={c.execucaoId}
      onExecucaoChange={c.setExecucaoId}
    />
  ),
  fila: (c) => <AbaFilaZapi slug={c.slug} apiUrl={c.apiUrl} />,
  configuracao: (c) => <AbaConfiguracao slug={c.slug} apiUrl={c.apiUrl} />,
};

function Aviso({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center p-6 text-13 text-secondary">{children}</div>;
}

export const DisparoApp = observer(function DisparoApp({ slug }: { slug: string }) {
  const { can, isLoading: carregandoPermissao } = useMyWorkspaceActions(slug);
  const { data: config, isLoading: carregandoConfig } = useChatConfig(slug);
  const [aba, setAba] = useState<AbaDoDisparo>("mensagens");
  const [mensagemId, setMensagemId] = useState("");
  const [execucaoId, setExecucaoId] = useState<string | null>(null);

  if (carregandoPermissao || carregandoConfig) return <Aviso>Carregando…</Aviso>;
  if (!can(ACAO_DO_DISPARO)) return <Aviso>Você não tem permissão para disparar mensagens.</Aviso>;
  if (!config?.enabled) return <Aviso>O chat está desligado neste espaço.</Aviso>;

  const contexto: Contexto = {
    slug,
    apiUrl: config.api_url,
    mensagemId,
    execucaoId,
    setMensagemId,
    setExecucaoId,
    goTo: setAba,
  };

  return (
    <div className="flex h-full w-full flex-col">
      <header className="flex items-center gap-3 border-b border-subtle bg-surface-1 px-5 py-3.5">
        <Link
          href={`/${slug}/chat`}
          className="grid size-8 place-items-center rounded-lg border border-subtle text-secondary transition-colors hover:bg-layer-1 hover:text-primary"
          title="Voltar ao atendimento"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <span className="grid size-9 place-items-center rounded-lg bg-accent-subtle text-accent-primary">
          <Megaphone className="h-4 w-4" />
        </span>
        <div className="flex flex-col">
          <span className="text-15 leading-tight font-semibold text-primary">Disparo de mensagens</span>
          <span className="text-12 text-tertiary">Mensagens em massa pelo WhatsApp do espaço.</span>
        </div>
      </header>
      <nav className="flex gap-1 overflow-x-auto border-b border-subtle bg-surface-1 px-5 py-2.5">
        {ABAS_DO_DISPARO.map((a) => (
          <button
            key={a.key}
            onClick={() => setAba(a.key)}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1.5 text-13 transition-colors",
              aba === a.key
                ? "bg-accent-subtle font-medium text-accent-primary"
                : "text-secondary hover:bg-layer-1 hover:text-primary"
            )}
          >
            {a.label}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto bg-layer-1">
        <div className="mx-auto w-full max-w-5xl p-6">{CONTEUDO_DA_ABA[aba](contexto)}</div>
      </div>
    </div>
  );
});
