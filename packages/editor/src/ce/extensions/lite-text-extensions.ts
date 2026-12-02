/**
 * Blocos extras da caixa de comentário. O anexo entra aqui para que arquivo
 * solto, colado ou escolhido no comentário vire anexo (vídeo com player), como
 * já acontece na descrição do chamado.
 */
import type { AnyExtension } from "@tiptap/core";
import { AttachmentExtension } from "@/extensions/attachment";
import type { IEditorProps, TExtensions } from "@/types";

type TLiteTextEditorAdditionalExtensionsProps = Pick<IEditorProps, "fileHandler"> & {
  disabledExtensions: TExtensions[];
  isEditable: boolean;
};

type TRegistro = {
  isEnabled: (disabledExtensions: TExtensions[]) => boolean;
  getExtension: (props: TLiteTextEditorAdditionalExtensionsProps) => AnyExtension;
};

const REGISTRO: TRegistro[] = [
  {
    isEnabled: (disabledExtensions) => !disabledExtensions.includes("attachment"),
    getExtension: ({ fileHandler, isEditable }) => AttachmentExtension({ fileHandler, isEditable }),
  },
];

export const LiteTextEditorAdditionalExtensions = (props: TLiteTextEditorAdditionalExtensionsProps): AnyExtension[] =>
  REGISTRO.filter((registro) => registro.isEnabled(props.disabledExtensions)).map((registro) =>
    registro.getExtension(props)
  );
