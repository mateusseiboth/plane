/**
 * Comentário só com anexo (vídeo, PDF) é conteúdo: o botão de enviar não pode
 * ficar desligado como se a caixa estivesse vazia.
 */
import { describe, expect, it } from "bun:test";
import { isCommentEmpty } from "./string";

describe("isCommentEmpty", () => {
  it("caixa vazia é vazia", () => {
    expect(isCommentEmpty("<p></p>")).toBe(true);
    expect(isCommentEmpty("")).toBe(true);
  });

  it("comentário só com anexo não é vazio", () => {
    expect(isCommentEmpty('<attachment-component id="a" src="asset" name="video.mp4"></attachment-component>')).toBe(
      false
    );
  });

  it("conteúdo do editor só com o bloco de anexo não é vazio", () => {
    expect(isCommentEmpty({ type: "doc", content: [{ type: "attachmentComponent", attrs: { src: "asset" } }] })).toBe(
      false
    );
  });

  it("comentário só com imagem continua não vazio", () => {
    expect(isCommentEmpty('<image-component src="asset"></image-component>')).toBe(false);
  });
});
