/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { Editor } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { insertAttachment } from "@/helpers/editor-commands";
import { EDITOR_FILE_KIND, resolveEditorFileKind } from "@/helpers/file-kind";
import type { EditorFileKind } from "@/helpers/file-kind";
// types
import type { TEditorCommands, TExtensions } from "@/types";

type Props = {
  disabledExtensions?: TExtensions[];
  flaggedExtensions?: TExtensions[];
  editor: Editor;
};

/**
 * Arquivo solto ou colado no editor: imagem vira bloco de imagem e qualquer
 * outro arquivo (vídeo, PDF, planilha, compactado) vira anexo. Não há lista de
 * tipos aceitos: antes o que ficava fora dela sumia sem aviso.
 */
export const DropHandlerPlugin = (props: Props): Plugin => {
  const { disabledExtensions, flaggedExtensions, editor } = props;

  return new Plugin({
    key: new PluginKey("drop-handler-plugin"),
    props: {
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!editor.isEditable || files.length === 0) return false;
        event.preventDefault();
        insertFilesSafely({
          disabledExtensions,
          flaggedExtensions,
          editor,
          files,
          initialPos: view.state.selection.from,
          event: "drop",
        });
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (!editor.isEditable || moved || files.length === 0) return false;
        event.preventDefault();
        const coordinates = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (!coordinates) return true;
        insertFilesSafely({
          disabledExtensions,
          flaggedExtensions,
          editor,
          files,
          initialPos: coordinates.pos,
          event: "drop",
        });
        return true;
      },
    },
  });
};

type InsertFilesSafelyArgs = {
  disabledExtensions?: TExtensions[];
  flaggedExtensions?: TExtensions[];
  editor: Editor;
  event: "insert" | "drop";
  files: File[];
  initialPos: number;
  type?: Extract<TEditorCommands, "attachment" | "image">;
};

type InsertFile = (args: { editor: Editor; event: "insert" | "drop"; file: File; pos: number }) => void;

const INSERT_BY_KIND: Record<EditorFileKind, InsertFile> = {
  [EDITOR_FILE_KIND.IMAGE]: ({ editor, event, file, pos }) => {
    editor.commands.insertImageComponent({ file, pos, event });
  },
  [EDITOR_FILE_KIND.ATTACHMENT]: ({ editor, event, file, pos }) => {
    insertAttachment({ editor, event, file, pos });
  },
};

export const insertFilesSafely = async (args: InsertFilesSafelyArgs) => {
  const { disabledExtensions, editor, event, files, initialPos, type } = args;
  const isImageEnabled = !disabledExtensions?.includes("image");
  let pos = initialPos;

  for (const file of files) {
    // safe insertion
    pos = Math.min(pos, editor.state.doc.content.size);
    const kind = type ?? resolveEditorFileKind(file, { isImageEnabled });
    try {
      INSERT_BY_KIND[kind]({ editor, event, file, pos });
    } catch (error) {
      console.error(`Error while ${event}ing file:`, error);
    }
    // Move to the next position
    pos += 1;
  }
};
