/**
 * A barra do comentário tem o botão de anexar arquivo (vídeo, PDF, planilha),
 * além do de imagem.
 */
import { describe, expect, it } from "bun:test";
import { ATTACHMENT_ITEM, TOOLBAR_ITEMS } from "@/constants/editor";

describe("TOOLBAR_ITEMS.lite", () => {
  it("tem o item de anexar arquivo", () => {
    const chaves = Object.values(TOOLBAR_ITEMS.lite)
      .flat()
      .map((item) => item.itemKey);
    expect(chaves).toContain(ATTACHMENT_ITEM.itemKey);
    expect(ATTACHMENT_ITEM.itemKey).toBe("attachment");
  });
});
