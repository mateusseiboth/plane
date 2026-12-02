/**
 * Cartão do anexo. Com arquivo: o nome em link para o arquivo, o tamanho e o
 * botão de baixar; vídeo que o navegador toca aparece no player acima. Sem
 * arquivo (recém-inserido): o botão de envio, para quem pode editar.
 */
import { NodeViewWrapper } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { Download, Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn, convertBytesToSize } from "@plane/utils";
import { ATTACHMENT_VIEW, getFileSizeLimit, resolveAttachmentView } from "@/helpers/file-kind";
import type { AttachmentView } from "@/helpers/file-kind";
import type { AttachmentExtensionType, TAttachmentAttributes } from "../types";
import { VideoDoAnexo } from "@/extensions/attachment/components/video-do-anexo";

export type AttachmentNodeViewProps = Omit<NodeViewProps, "extension" | "updateAttributes"> & {
  extension: AttachmentExtensionType;
  node: NodeViewProps["node"] & { attrs: TAttachmentAttributes };
  updateAttributes: (attrs: Partial<TAttachmentAttributes>) => void;
};

/** O endereço do arquivo depende de onde ele mora (espaço ou sistema). */
function useAssetUrl(src: string | null, getUrl: (path: string) => Promise<string>) {
  const [url, setUrl] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!src) return;
    let ativo = true;
    getUrl(src)
      .then((valor) => ativo && setUrl(valor))
      .catch(() => ativo && setUrl(undefined));
    return () => {
      ativo = false;
    };
  }, [getUrl, src]);
  return url;
}

type PreviewProps = {
  name: string;
  sourceUrl?: string;
  largura: number | null;
  isEditable: boolean;
  onResize: (largura: number) => void;
};

const PREVIEW_BY_VIEW: Record<AttachmentView, (props: PreviewProps) => ReactNode> = {
  [ATTACHMENT_VIEW.VIDEO]: ({ sourceUrl, ...props }) =>
    sourceUrl ? <VideoDoAnexo sourceUrl={sourceUrl} {...props} /> : null,
  [ATTACHMENT_VIEW.FILE]: () => null,
};

const BYTES_POR_MB = 1024 * 1024;

export function AttachmentNodeView(props: AttachmentNodeViewProps) {
  const { editor, extension, node, selected, updateAttributes } = props;
  const { id, src, name, size, mimetype, width } = node.attrs;
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const downloadUrl = useAssetUrl(src, extension.options.getDownloadSource);
  const sourceUrl = useAssetUrl(src, extension.options.getSource);
  const nome = name ?? "Arquivo";

  const uploadFile = useCallback(
    async (file: File) => {
      const upload = extension.options.upload;
      if (!upload || !id) return;
      const limite = getFileSizeLimit(file, extension.storage.maxFileSize);
      if (limite && file.size > limite) {
        setErro(`O arquivo passa do limite de ${Math.round(limite / BYTES_POR_MB)} MB.`);
        return;
      }
      setEnviando(true);
      setErro(null);
      try {
        const assetId = await upload(id, file);
        updateAttributes({ src: assetId, name: file.name, size: file.size, mimetype: file.type || null });
      } catch {
        setErro("Não foi possível enviar o arquivo. Tente de novo.");
      } finally {
        setEnviando(false);
      }
    },
    [extension, id, updateAttributes]
  );

  // Arquivo solto no editor: envia assim que o bloco aparece. Inserido pelo
  // menu "/": abre o seletor uma vez, só na aba de quem inseriu.
  useEffect(() => {
    if (src || !id) return;
    const pendente = extension.storage.pendingFiles.get(id);
    if (pendente) {
      extension.storage.pendingFiles.delete(id);
      void uploadFile(pendente);
      return;
    }
    if (!extension.storage.openPicker.delete(id)) return;
    inputRef.current?.click();
  }, [extension, id, src, uploadFile]);

  const podeEnviar = editor.isEditable && !!extension.options.upload;
  const preview = src
    ? PREVIEW_BY_VIEW[resolveAttachmentView(mimetype)]({
        name: nome,
        sourceUrl,
        largura: width,
        isEditable: editor.isEditable,
        onResize: (largura) => updateAttributes({ width: largura }),
      })
    : null;

  return (
    <NodeViewWrapper>
      {preview && (
        <div contentEditable={false} className="not-prose mt-2">
          {preview}
        </div>
      )}
      <div
        data-drag-handle
        contentEditable={false}
        className={cn("not-prose my-2 flex items-center gap-3 rounded-md border border-subtle bg-layer-1 px-3 py-2", {
          "border-accent-subtle-1 bg-accent-subtle": selected,
        })}
      >
        <Paperclip className="size-4 flex-shrink-0 text-tertiary" />
        {src ? (
          <>
            <div className="min-w-0 flex-1">
              <a
                href={sourceUrl ?? downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-14 text-accent-primary hover:underline"
              >
                {nome}
              </a>
              {size ? <p className="text-12 text-tertiary">{convertBytesToSize(size)}</p> : null}
            </div>
            {downloadUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Baixar ${nome}`}
                className="grid size-7 flex-shrink-0 place-items-center rounded-sm text-secondary hover:bg-layer-2"
              >
                <Download className="size-4" />
              </a>
            )}
          </>
        ) : (
          <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <p className={cn("truncate text-13", erro ? "text-danger-primary" : "text-tertiary")}>
              {erro ?? (enviando ? "Enviando arquivo..." : "Anexo sem arquivo.")}
            </p>
            {podeEnviar && !enviando && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex-shrink-0 rounded-sm px-2 py-1 text-13 text-accent-primary hover:bg-layer-2"
              >
                Escolher arquivo
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const arquivo = e.target.files?.[0];
                e.target.value = "";
                if (arquivo) void uploadFile(arquivo);
              }}
            />
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
