/**
 * Imagens do editor no papel: o editor grava `<image-component src="<asset>">`,
 * que o sanitizador da impressão descarta. Puro.
 * Rodar com `bun test core/components/print`.
 */
import { describe, expect, it } from "bun:test";
import { resolveEditorImages } from "@/components/print/editor-images";

const resolveSrc = (assetId: string) => `https://api.exemplo/api/assets/v2/workspaces/ws/${assetId}/`;

describe("resolveEditorImages", () => {
  it("troca o image-component por img com a URL do asset", () => {
    const html =
      '<p>antes</p><image-component src="019f-aa" id="b1" width="450px" height="300px" aspectratio="1.5" alignment="left"></image-component><p>depois</p>';

    expect(resolveEditorImages(html, resolveSrc)).toBe(
      '<p>antes</p><img src="https://api.exemplo/api/assets/v2/workspaces/ws/019f-aa/" width="450" alt=""><p>depois</p>'
    );
  });

  it("aceita o image-component sem largura e autofechado", () => {
    expect(resolveEditorImages('<image-component src="019f-bb" />', resolveSrc)).toBe(
      '<img src="https://api.exemplo/api/assets/v2/workspaces/ws/019f-bb/" alt="">'
    );
  });

  it("mantém a URL que já é absoluta ou embutida", () => {
    const html =
      '<image-component src="https://cdn.exemplo/foto.png"></image-component><image-component src="data:image/png;base64,AAA"></image-component>';

    expect(resolveEditorImages(html, resolveSrc)).toBe(
      '<img src="https://cdn.exemplo/foto.png" alt=""><img src="data:image/png;base64,AAA" alt="">'
    );
  });

  it("descarta o image-component ainda sem arquivo enviado", () => {
    expect(resolveEditorImages('<p>a</p><image-component src="" id="b2"></image-component>', resolveSrc)).toBe(
      "<p>a</p>"
    );
  });

  it("não mexe no HTML sem imagem do editor", () => {
    const html = '<p>texto <img src="https://cdn.exemplo/x.png"></p>';
    expect(resolveEditorImages(html, resolveSrc)).toBe(html);
  });
});
