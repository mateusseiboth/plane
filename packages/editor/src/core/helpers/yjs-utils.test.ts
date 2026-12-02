/**
 * O anexo (arquivo ou vídeo) sobrevive à conversão HTML ↔ Yjs também no editor
 * de texto rico (descrição do chamado), não só no de documentos.
 * Rodar com `bun test src/core/helpers` dentro de packages/editor.
 */
import { describe, expect, it } from "bun:test";
import { convertHTMLDocumentToAllFormats } from "@/helpers/yjs-utils";

const VIDEO =
  '<attachment-component id="v1" src="asset-9" name="erro na tela.mp4" size="4096" mimetype="video/mp4"></attachment-component>';

describe("anexo no editor de texto rico", () => {
  it("mantém arquivo, nome, tamanho e tipo na ida e volta", () => {
    const { description_html } = convertHTMLDocumentToAllFormats({
      document_html: `<p>Antes</p>${VIDEO}<p>Depois</p>`,
      variant: "rich",
    });
    expect(description_html).toContain("<attachment-component");
    expect(description_html).toContain('src="asset-9"');
    expect(description_html).toContain('name="erro na tela.mp4"');
    expect(description_html).toContain('mimetype="video/mp4"');
    expect(description_html.indexOf("Antes")).toBeLessThan(description_html.indexOf("attachment-component"));
  });

  it("o editor de documentos continua com o anexo", () => {
    const { description_html } = convertHTMLDocumentToAllFormats({
      document_html: `<p>Antes</p>${VIDEO}`,
      variant: "document",
    });
    expect(description_html).toContain('src="asset-9"');
  });
});
