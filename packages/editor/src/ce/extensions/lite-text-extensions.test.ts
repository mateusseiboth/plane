/**
 * Caixa de comentário: arquivo solto ou escolhido vira anexo (vídeo com
 * player), igual à descrição do chamado. Sem o bloco aqui, o arquivo solto
 * sumia sem aviso.
 */
import { describe, expect, it } from "bun:test";
import { CORE_EXTENSIONS } from "@/constants/extension";
import type { TFileHandler } from "@/types";
import { LiteTextEditorAdditionalExtensions } from "@/plane-editor/extensions/lite-text-extensions";

const fileHandler = {
  getAssetSrc: async () => "",
  getAssetDownloadSrc: async () => "",
  upload: async () => "asset",
  validation: { maxFileSize: 5 * 1024 * 1024 },
} as unknown as TFileHandler;

const readNomes = (disabledExtensions: string[]) =>
  LiteTextEditorAdditionalExtensions({
    disabledExtensions: disabledExtensions as never,
    fileHandler,
    isEditable: true,
  }).map((extensao) => extensao.name);

describe("LiteTextEditorAdditionalExtensions", () => {
  it("o comentário aceita anexo", () => {
    expect(readNomes([])).toContain(CORE_EXTENSIONS.ATTACHMENT);
  });

  it("quem desliga o anexo fica sem ele", () => {
    expect(readNomes(["attachment"])).not.toContain(CORE_EXTENSIONS.ATTACHMENT);
  });
});
