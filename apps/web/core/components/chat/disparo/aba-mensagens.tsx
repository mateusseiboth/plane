/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

"use client";

import { useState } from "react";
import { History, Image as ImageIcon, Paperclip, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { groupErrosPorCampo } from "@/components/chat/ligacoes/ligacao-helpers";
import { buildFormDaMensagem, isImagem } from "@/components/chat/disparo/disparo-helpers";
import {
  BOTAO,
  BOTAO_DE_ICONE,
  BOTAO_SECUNDARIO,
  CABECALHO,
  CAIXA,
  CELULA,
  ERRO_DO_CAMPO,
  ROTULO,
  TABELA,
  formatDataHora,
  toastErro,
  toastSucesso,
} from "@/components/chat/disparo/estilos";
import { useMensagensDeDisparo } from "@/components/chat/disparo/use-disparo";
import { CartaoDoChat } from "@/components/chat/cartao-do-chat";
import type { ErroDoDisparo, MensagemDeDisparo } from "@/services/disparo.service";

type Props = {
  slug: string;
  apiUrl: string;
  onEnviar: (mensagemId: string) => void;
  onHistorico: (mensagemId: string) => void;
};

type Rascunho = { id: string | null; titulo: string; texto: string; arquivo: File | null; removerArquivo: boolean };

const NOVO: Rascunho = { id: null, titulo: "", texto: "", arquivo: null, removerArquivo: false };

const fromMensagem = (m: MensagemDeDisparo): Rascunho => ({
  id: m.id,
  titulo: m.titulo,
  texto: m.texto ?? "",
  arquivo: null,
  removerArquivo: false,
});

function FormDaMensagem({
  slug,
  apiUrl,
  inicial,
  arquivoAtual,
  onClose,
}: {
  slug: string;
  apiUrl: string;
  inicial: Rascunho;
  arquivoAtual: string | null;
  onClose: (salvou: boolean) => void;
}) {
  const { api } = useMensagensDeDisparo(apiUrl, slug);
  const [rascunho, setRascunho] = useState(inicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  const update = (parte: Partial<Rascunho>) => setRascunho((r) => ({ ...r, ...parte }));

  const save = (form: FormData) =>
    rascunho.id ? api.updateMensagem(slug, rascunho.id, form) : api.createMensagem(slug, form);

  const onSave = async () => {
    setErros({});
    setSalvando(true);
    try {
      await save(buildFormDaMensagem(rascunho));
      toastSucesso("Mensagem salva.");
      onClose(true);
    } catch (e) {
      setErros(groupErrosPorCampo(e as ErroDoDisparo));
      toastErro(e, "Não foi possível salvar a mensagem.");
    } finally {
      setSalvando(false);
    }
  };

  const nomeDoArquivo = rascunho.arquivo?.name ?? (rascunho.removerArquivo ? null : arquivoAtual);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <CartaoDoChat
        titulo={rascunho.id ? "Editar mensagem" : "Nova mensagem"}
        descricao="Com arquivo, o texto vai como legenda."
      >
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="disparo-titulo" className={ROTULO}>
              Título
            </label>
            <input
              id="disparo-titulo"
              value={rascunho.titulo}
              onChange={(e) => update({ titulo: e.target.value })}
              className={CAIXA}
              placeholder="Ex.: Aviso de manutenção"
              maxLength={200}
            />
            {erros.titulo && <p className={ERRO_DO_CAMPO}>{erros.titulo}</p>}
          </div>
          <div>
            <label htmlFor="disparo-texto" className={ROTULO}>
              Texto
            </label>
            <textarea
              id="disparo-texto"
              value={rascunho.texto}
              onChange={(e) => update({ texto: e.target.value })}
              className={`${CAIXA} min-h-36 resize-y`}
              placeholder="Escreva a mensagem que os contatos vão receber."
              maxLength={4000}
            />
            <div className="mt-1 flex justify-between text-11 text-tertiary">
              {erros.texto ? <p className="text-danger-primary">{erros.texto}</p> : <span />}
              <span>{rascunho.texto.length}/4000</span>
            </div>
          </div>
          <div>
            <span className={ROTULO}>Arquivo</span>
            <label
              htmlFor="disparo-arquivo"
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-subtle bg-layer-1 px-4 py-3 transition-colors hover:border-accent-strong"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-layer-2 text-secondary">
                <Paperclip className="h-4 w-4" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-13 font-medium text-primary">{nomeDoArquivo ?? "Escolher arquivo"}</span>
                <span className="text-11 text-tertiary">Imagem ou PDF, até 10 MB</span>
              </span>
            </label>
            <input
              id="disparo-arquivo"
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
              onChange={(e) => update({ arquivo: e.target.files?.[0] ?? null })}
              className="sr-only"
            />
            {arquivoAtual && !rascunho.arquivo && (
              <label className="mt-2 flex items-center gap-2 text-12 text-secondary">
                <input
                  type="checkbox"
                  checked={rascunho.removerArquivo}
                  onChange={(e) => update({ removerArquivo: e.target.checked })}
                />
                Remover o arquivo atual
              </label>
            )}
            {erros.arquivo && <p className={ERRO_DO_CAMPO}>{erros.arquivo}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-subtle pt-4">
            <button onClick={() => onClose(false)} className={BOTAO_SECUNDARIO}>
              Cancelar
            </button>
            <button onClick={() => void onSave()} disabled={salvando} className={BOTAO}>
              Salvar mensagem
            </button>
          </div>
        </div>
      </CartaoDoChat>
      <PreviaDoWhatsapp texto={rascunho.texto} arquivo={nomeDoArquivo} />
    </div>
  );
}

/** Como a mensagem chega no WhatsApp do contato. */
function PreviaDoWhatsapp({ texto, arquivo }: { texto: string; arquivo: string | null }) {
  const vazia = !texto.trim() && !arquivo;
  return (
    <aside className="flex flex-col gap-2">
      <span className="text-12 font-medium text-secondary">Prévia</span>
      <div className="flex min-h-64 flex-col justify-end gap-2 rounded-xl border border-subtle bg-layer-2 p-4">
        {vazia ? (
          <p className="m-auto text-center text-12 text-tertiary">A prévia aparece enquanto você escreve.</p>
        ) : (
          <div className="shadow-sm ml-auto flex max-w-[90%] flex-col gap-1.5 rounded-xl rounded-tr-sm bg-label-emerald-bg px-3 py-2 text-label-emerald-text">
            {arquivo && (
              <span className="flex items-center gap-1.5 rounded-md bg-surface-1/60 px-2 py-1.5 text-12">
                <Paperclip className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{arquivo}</span>
              </span>
            )}
            {texto.trim() && <p className="text-13 whitespace-pre-wrap">{texto}</p>}
            <span className="self-end text-10 opacity-70">agora</span>
          </div>
        )}
      </div>
    </aside>
  );
}

export function AbaMensagens({ slug, apiUrl, onEnviar, onHistorico }: Props) {
  const { data: mensagens, isLoading, refetch, api } = useMensagensDeDisparo(apiUrl, slug);
  const [editando, setEditando] = useState<{ rascunho: Rascunho; arquivo: string | null } | null>(null);

  const onClose = (salvou: boolean) => {
    setEditando(null);
    if (salvou) void refetch();
  };

  const onDelete = async (m: MensagemDeDisparo) => {
    if (!window.confirm(`Excluir a mensagem "${m.titulo}"? O histórico de envios continua disponível.`)) return;
    try {
      await api.deleteMensagem(slug, m.id);
      void refetch();
    } catch (e) {
      toastErro(e, "Não foi possível excluir a mensagem.");
    }
  };

  const onStatus = async (m: MensagemDeDisparo) => {
    if (!window.confirm(`Publicar a imagem de "${m.titulo}" no Status do WhatsApp?`)) return;
    try {
      await api.sendStatus(slug, m.id);
      toastSucesso("Imagem publicada no Status.");
    } catch (e) {
      toastErro(e, "Não foi possível publicar no Status.");
    }
  };

  return (
    <div className="space-y-4">
      {editando ? (
        <FormDaMensagem
          slug={slug}
          apiUrl={apiUrl}
          inicial={editando.rascunho}
          arquivoAtual={editando.arquivo}
          onClose={onClose}
        />
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-15 font-semibold text-primary">Mensagens</span>
            <span className="text-12 text-tertiary">Modelos prontos para enviar e publicar no Status.</span>
          </div>
          <button
            onClick={() => setEditando({ rascunho: NOVO, arquivo: null })}
            className={`${BOTAO} flex items-center gap-1.5`}
          >
            <Plus className="h-4 w-4" /> Nova mensagem
          </button>
        </div>
      )}

      {isLoading && <p className="text-13 text-tertiary">Carregando…</p>}
      {!isLoading && mensagens.length === 0 && !editando && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-subtle bg-surface-1 px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-accent-subtle text-accent-primary">
            <Send className="h-5 w-5" />
          </span>
          <div className="flex flex-col gap-1">
            <span className="text-14 font-medium text-primary">Nenhuma mensagem cadastrada</span>
            <span className="text-12 text-tertiary">Crie a primeira mensagem para enviar aos contatos.</span>
          </div>
        </div>
      )}
      {mensagens.length > 0 && (
        <div className="shadow-sm overflow-hidden rounded-xl border border-subtle bg-surface-1">
          <table className={TABELA}>
            <thead className={CABECALHO}>
              <tr>
                <th className={CELULA}>Título</th>
                <th className={CELULA}>Arquivo</th>
                <th className={CELULA}>Último envio</th>
                <th className={CELULA}>Destinatários</th>
                <th className={CELULA} />
              </tr>
            </thead>
            <tbody>
              {mensagens.map((m) => (
                <tr key={m.id} className="border-b border-subtle last:border-b-0 hover:bg-layer-1">
                  <td className={CELULA}>
                    <div className="font-medium text-primary">{m.titulo}</div>
                    {m.texto && <div className="line-clamp-1 text-12 text-tertiary">{m.texto}</div>}
                  </td>
                  <td className={CELULA}>
                    {m.media_key && (
                      <a
                        href={api.mediaUrl(m.media_key, m.media_mime)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-12 text-accent-primary hover:underline"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> {m.media_name}
                      </a>
                    )}
                  </td>
                  <td className={CELULA}>{formatDataHora(m.ultimo_envio?.created_at)}</td>
                  <td className={CELULA}>{m.ultimo_envio?.total ?? ""}</td>
                  <td className={`${CELULA} text-right whitespace-nowrap`}>
                    <div className="flex justify-end gap-0.5">
                      <button onClick={() => onEnviar(m.id)} className={BOTAO_DE_ICONE} title="Enviar">
                        <Send className="h-4 w-4" />
                      </button>
                      {isImagem(m.media_mime) && (
                        <button onClick={() => void onStatus(m)} className={BOTAO_DE_ICONE} title="Publicar no Status">
                          <ImageIcon className="h-4 w-4" />
                        </button>
                      )}
                      <button onClick={() => onHistorico(m.id)} className={BOTAO_DE_ICONE} title="Histórico de envios">
                        <History className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setEditando({ rascunho: fromMensagem(m), arquivo: m.media_name })}
                        className={BOTAO_DE_ICONE}
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => void onDelete(m)} className={BOTAO_DE_ICONE} title="Excluir">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
