/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ReactNode } from "react";

type Props = {
  titulo: string;
  descricao?: string;
  /** Botões à direita do título. */
  acoes?: ReactNode;
  children: ReactNode;
};

/** Cartão das telas de configuração e disparo do chat: título, apoio e conteúdo. */
export function CartaoDoChat({ titulo, descricao, acoes, children }: Props) {
  return (
    <section className="shadow-sm rounded-xl border border-subtle bg-surface-1">
      <header className="flex items-start justify-between gap-4 border-b border-subtle px-5 py-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-14 font-semibold text-primary">{titulo}</h3>
          {descricao && <p className="text-12 text-tertiary">{descricao}</p>}
        </div>
        {acoes && <div className="flex shrink-0 items-center gap-2">{acoes}</div>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Rótulo e campo, com a dica do que o texto aceita. */
export function CampoDoChat({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between gap-2 text-12 font-medium text-secondary">
        {rotulo}
        {dica && <span className="font-mono rounded bg-layer-2 px-1.5 py-0.5 text-10 text-tertiary">{dica}</span>}
      </span>
      {children}
    </label>
  );
}
