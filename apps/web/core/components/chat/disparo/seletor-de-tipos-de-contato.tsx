/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

"use client";

import { useEntityContactTypes } from "@/hooks/use-entity-contacts";

type Props = {
  slug: string;
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
};

/** Tipos de responsável que recebem o disparo (Prefeito, Contador…). Nenhum marcado: todos. */
export function SeletorDeTiposDeContato({ slug, value, onChange, error }: Props) {
  const { types } = useEntityContactTypes(slug);
  const ativos = types.filter((t) => t.is_active !== false);

  const toggle = (id: string, checked: boolean) =>
    onChange(checked ? [...value, id] : value.filter((atual) => atual !== id));

  return (
    <div>
      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-subtle bg-surface-2 p-2">
        {ativos.length === 0 && <p className="text-12 text-secondary">Nenhum tipo de contato cadastrado.</p>}
        {ativos.map((tipo) => {
          const marcado = value.includes(tipo.id);
          return (
            <label
              key={tipo.id}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-12 ${
                marcado
                  ? "border-accent-strong bg-accent-primary/10 text-accent-primary"
                  : "border-subtle text-secondary hover:bg-layer-1"
              }`}
            >
              <input
                type="checkbox"
                checked={marcado}
                onChange={(e) => toggle(tipo.id, e.target.checked)}
                className="accent-accent-primary h-3.5 w-3.5"
              />
              {tipo.name}
            </label>
          );
        })}
      </div>
      <p className="mt-1 text-11 text-tertiary">Nenhum marcado: envia para todos os tipos.</p>
      {error && <p className="mt-1 text-12 text-danger-primary">{error}</p>}
    </div>
  );
}
