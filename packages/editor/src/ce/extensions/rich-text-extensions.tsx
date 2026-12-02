/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { AnyExtension, Extensions } from "@tiptap/core";
// extensions
import { ATTACHMENT_SLASH_COMMAND, AttachmentExtension } from "@/extensions/attachment";
import { SlashCommands } from "@/extensions/slash-commands/root";
// types
import type { IEditorProps, TExtensions } from "@/types";

export type TRichTextEditorAdditionalExtensionsProps = Pick<
  IEditorProps,
  "disabledExtensions" | "flaggedExtensions" | "fileHandler" | "extendedEditorProps" | "slashCommandAdditionalOptions"
> & {
  isEditable: boolean;
};

/**
 * Registry entry configuration for extensions
 */
export type TRichTextEditorAdditionalExtensionsRegistry = {
  /** Determines if the extension should be enabled based on disabled extensions */
  isEnabled: (disabledExtensions: TExtensions[], flaggedExtensions: TExtensions[]) => boolean;
  /** Returns the extension instance(s) when enabled */
  getExtension: (props: TRichTextEditorAdditionalExtensionsProps) => AnyExtension | undefined;
};

/** Anexo: qualquer arquivo vira link para ele; vídeo abre no player. */
const isAttachmentEnabled = (disabledExtensions: TExtensions[]) => !disabledExtensions.includes("attachment");

const extensionRegistry: TRichTextEditorAdditionalExtensionsRegistry[] = [
  {
    isEnabled: (disabledExtensions) => !disabledExtensions.includes("slash-commands"),
    getExtension: ({ disabledExtensions, flaggedExtensions, slashCommandAdditionalOptions = [] }) =>
      SlashCommands({
        disabledExtensions,
        flaggedExtensions,
        additionalOptions: isAttachmentEnabled(disabledExtensions)
          ? [...slashCommandAdditionalOptions, ATTACHMENT_SLASH_COMMAND]
          : slashCommandAdditionalOptions,
      }),
  },
  {
    isEnabled: isAttachmentEnabled,
    getExtension: ({ fileHandler, isEditable }) => AttachmentExtension({ fileHandler, isEditable }),
  },
];

export function RichTextEditorAdditionalExtensions(props: TRichTextEditorAdditionalExtensionsProps) {
  const { disabledExtensions, flaggedExtensions } = props;

  const extensions: Extensions = extensionRegistry
    .filter((config) => config.isEnabled(disabledExtensions, flaggedExtensions))
    .map((config) => config.getExtension(props))
    .filter((extension): extension is AnyExtension => extension !== undefined);

  return extensions;
}
