/**
 * A barra do comentário dispara os itens por chave: sem o item "attachment"
 * o botão de anexar arquivo não faria nada.
 */
import { describe, expect, it } from "bun:test";
import type { Editor } from "@tiptap/react";
import { getEditorMenuItems } from "@/components/menus/menu-items";

describe("getEditorMenuItems", () => {
  it("tem o item de anexar arquivo", () => {
    const itens = getEditorMenuItems({} as Editor);
    expect(itens.map((item) => item.key)).toContain("attachment");
  });
});
