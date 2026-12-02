/**
 * Que bloco cada arquivo vira no editor e como o anexo aparece.
 * Rodar com `bun test src/core/helpers` dentro de packages/editor.
 */
import { describe, expect, it } from "bun:test";
import {
  ATTACHMENT_VIEW,
  EDITOR_FILE_KIND,
  splitFilesByKind,
  resolveAttachmentView,
  resolveEditorFileKind,
  getFileSizeLimit,
} from "@/helpers/file-kind";

const arquivo = (type: string) => ({ type });

describe("resolveEditorFileKind", () => {
  it("imagem aceita vira bloco de imagem", () => {
    expect(resolveEditorFileKind(arquivo("image/png"), { isImageEnabled: true })).toBe(EDITOR_FILE_KIND.IMAGE);
  });

  it("vídeo vira anexo", () => {
    expect(resolveEditorFileKind(arquivo("video/mp4"), { isImageEnabled: true })).toBe(EDITOR_FILE_KIND.ATTACHMENT);
  });

  it("qualquer outro arquivo vira anexo, até sem tipo conhecido", () => {
    for (const tipo of ["application/pdf", "application/x-7z-compressed", "application/x-msdownload", ""]) {
      expect(resolveEditorFileKind(arquivo(tipo), { isImageEnabled: true })).toBe(EDITOR_FILE_KIND.ATTACHMENT);
    }
  });

  it("imagem que o bloco de imagem não exibe vira anexo", () => {
    expect(resolveEditorFileKind(arquivo("image/svg+xml"), { isImageEnabled: true })).toBe(EDITOR_FILE_KIND.ATTACHMENT);
  });

  it("sem o bloco de imagem, a imagem vira anexo", () => {
    expect(resolveEditorFileKind(arquivo("image/png"), { isImageEnabled: false })).toBe(EDITOR_FILE_KIND.ATTACHMENT);
  });
});

describe("resolveAttachmentView", () => {
  it("vídeo que o navegador toca abre no player", () => {
    for (const tipo of ["video/mp4", "video/webm", "video/ogg", "video/quicktime"]) {
      expect(resolveAttachmentView(tipo)).toBe(ATTACHMENT_VIEW.VIDEO);
    }
  });

  it("o resto é link para o arquivo", () => {
    for (const tipo of ["application/pdf", "video/x-msvideo", "", null]) {
      expect(resolveAttachmentView(tipo)).toBe(ATTACHMENT_VIEW.FILE);
    }
  });
});

describe("splitFilesByKind", () => {
  it("separa o que o bloco recebe do que vira outro bloco, na ordem", () => {
    const foto = arquivo("image/png");
    const video = arquivo("video/mp4");
    const outraFoto = arquivo("image/jpeg");
    expect(splitFilesByKind([video, foto, outraFoto], EDITOR_FILE_KIND.IMAGE)).toEqual({
      sameKind: [foto, outraFoto],
      otherKind: [video],
    });
  });
});

describe("getFileSizeLimit", () => {
  const MB = 1024 * 1024;

  it("vídeo vai até 100 MB, mesmo com o limite da instância menor", () => {
    expect(getFileSizeLimit({ type: "video/mp4" }, 5 * MB)).toBe(100 * MB);
    expect(getFileSizeLimit({ type: "video/x-matroska" }, 5 * MB)).toBe(100 * MB);
  });

  it("limite da instância maior que 100 MB vale também para vídeo", () => {
    expect(getFileSizeLimit({ type: "video/mp4" }, 200 * MB)).toBe(200 * MB);
  });

  it("os demais arquivos seguem o limite da instância", () => {
    expect(getFileSizeLimit({ type: "application/pdf" }, 5 * MB)).toBe(5 * MB);
    expect(getFileSizeLimit({ type: "" }, 5 * MB)).toBe(5 * MB);
  });
});
