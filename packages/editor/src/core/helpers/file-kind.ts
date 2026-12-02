/**
 * Que bloco um arquivo vira quando entra no editor (solto, colado ou escolhido)
 * e como o bloco de anexo o mostra.
 *
 * Imagem que o bloco de imagem exibe vira imagem. Todo o resto vira anexo, sem
 * lista de tipos permitidos: o anexo é um link para o arquivo, então não há
 * formato que ele não saiba mostrar. Vídeo que o navegador toca ganha o player.
 */
import { ACCEPTED_IMAGE_MIME_TYPES } from "@/constants/config";

export const EDITOR_FILE_KIND = { IMAGE: "image", ATTACHMENT: "attachment" } as const;
export type EditorFileKind = (typeof EDITOR_FILE_KIND)[keyof typeof EDITOR_FILE_KIND];

export const ATTACHMENT_VIEW = { VIDEO: "video", FILE: "file" } as const;
export type AttachmentView = (typeof ATTACHMENT_VIEW)[keyof typeof ATTACHMENT_VIEW];

/** Vídeos que os navegadores tocam direto num `<video>`. */
export const PLAYABLE_VIDEO_MIME_TYPES = ["video/mp4", "video/webm", "video/ogg", "video/quicktime"];

type FileKindOptions = { isImageEnabled: boolean };

export const resolveEditorFileKind = (file: Pick<File, "type">, { isImageEnabled }: FileKindOptions): EditorFileKind =>
  isImageEnabled && ACCEPTED_IMAGE_MIME_TYPES.includes(file.type)
    ? EDITOR_FILE_KIND.IMAGE
    : EDITOR_FILE_KIND.ATTACHMENT;

export const resolveAttachmentView = (mimeType: string | null): AttachmentView =>
  PLAYABLE_VIDEO_MIME_TYPES.includes(mimeType ?? "") ? ATTACHMENT_VIEW.VIDEO : ATTACHMENT_VIEW.FILE;

/**
 * Arquivos soltos sobre um bloco (de imagem, por exemplo): os do mesmo tipo do
 * bloco vão para ele; os outros viram o bloco certo para eles, em vez de serem
 * recusados por "tipo inválido".
 */
export const splitFilesByKind = <T extends Pick<File, "type">>(files: T[], kind: EditorFileKind) => {
  const isSameKind = (file: T) => resolveEditorFileKind(file, { isImageEnabled: true }) === kind;
  return { sameKind: files.filter(isSameKind), otherKind: files.filter((file) => !isSameKind(file)) };
};

/**
 * Vídeo tem faixa própria: a gravação de tela do problema passa fácil do limite
 * da instância (5 MB por padrão). O mesmo teto do portal do cliente.
 */
export const VIDEO_SIZE_LIMIT = 100 * 1024 * 1024;

const isVideo = (file: Pick<File, "type">) => file.type.startsWith("video/");

/** Tamanho máximo do arquivo: o da instância, ou o do vídeo quando for maior. */
export const getFileSizeLimit = (file: Pick<File, "type">, instanceLimit: number): number =>
  isVideo(file) ? Math.max(VIDEO_SIZE_LIMIT, instanceLimit) : instanceLimit;
