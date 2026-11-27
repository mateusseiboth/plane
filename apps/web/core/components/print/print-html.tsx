/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useParams } from "next/navigation";
// plane imports
import { cn, getEditorAssetSrc, isEmptyHtmlString, sanitizeHTMLForPrint } from "@plane/utils";
// local imports
import { resolveEditorImages } from "./editor-images";

type Props = {
  html?: string | null;
  fallback?: string;
  className?: string;
};

/**
 * Renderiza HTML do editor dentro de um documento de impressão, mantendo apenas
 * a formatação que faz sentido no papel. As imagens do editor saem junto.
 */
export const PrintHtml = function PrintHtml(props: Props) {
  const { html, fallback = "—", className } = props;
  const { workspaceSlug } = useParams();

  if (!html || isEmptyHtmlString(html)) return <p className={className}>{fallback}</p>;

  return (
    <div
      className={cn("print-rich-text", className)}
      dangerouslySetInnerHTML={{
        __html: sanitizeHTMLForPrint(
          // A rota do asset no nível do workspace serve também os assets de projeto.
          resolveEditorImages(html, (assetId) =>
            getEditorAssetSrc({ assetId, workspaceSlug: workspaceSlug?.toString() ?? "" })
          )
        ),
      }}
    />
  );
};
