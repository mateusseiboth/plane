"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useParams, useRouter } from "next/navigation";
import { Search, X, FileText, Inbox, ArrowUpRight } from "lucide-react";
import { cn, getPaginaPath } from "@plane/utils";
import { buildLinkDaSolicitacao } from "@/components/inbox/global/link-da-solicitacao";
import { NumerosDoChamado } from "@/components/issues/numeros-do-chamado";
import { formatNumeroNoSistema } from "@/helpers/numero-no-sistema.helper";
import { WorkspaceService } from "@/services/workspace.service";

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const workspaceService = new WorkspaceService();

const CATEGORY_LABEL: Record<string, string> = {
  "Work Items": "Chamados",
  Intakes: "Solicitações",
  Pages: "Páginas",
};

const CATEGORIES = ["Work Items", "Intakes", "Pages"] as const;

const PRIORITY_COLOR: Record<string, string> = {
  urgent: "text-red-600 bg-red-50",
  high: "text-orange-600 bg-orange-50",
  medium: "text-yellow-600 bg-yellow-50",
  low: "text-blue-600 bg-blue-50",
  none: "text-gray-500 bg-gray-50",
};

type SearchResult = {
  id: string;
  name: string;
  type: "issue" | "intake" | "page";
  sequence_id?: number | null;
  legacy_ticket_number?: string | null;
  ticket_number?: string | null;
  priority?: string | null;
  state?: { name: string; group: string } | null;
  project?: { id: string; identifier: string; name: string } | null;
  project_ids?: string[];
};

type TResults = { issues: SearchResult[]; intakes: SearchResult[]; pages: SearchResult[] };

const SEM_RESULTADOS: TResults = { issues: [], intakes: [], pages: [] };

/** Para onde cada tipo de resultado leva. A página sem sistema abre na wiki. */
const PATH_BY_TYPE: Record<SearchResult["type"], (slug: string, item: SearchResult) => string> = {
  intake: (slug, item) => buildLinkDaSolicitacao(slug, { projectId: item.project?.id ?? "", issueId: item.id }),
  issue: (slug, item) => `/${slug}/projects/${item.project?.id}/issues/${item.id}/`,
  page: (slug, item) => getPaginaPath({ workspaceSlug: slug, pageId: item.id, projectIds: item.project_ids }),
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

export function GlobalSearchModal({ isOpen, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TResults>(SEM_RESULTADOS);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { workspaceSlug } = useParams();
  const router = useRouter();
  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults(SEM_RESULTADOS);
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!debouncedQuery.trim() || !workspaceSlug) {
      setResults(SEM_RESULTADOS);
      return;
    }
    setLoading(true);
    workspaceService
      .globalSearch(workspaceSlug.toString(), debouncedQuery)
      .then((r) => setResults({ issues: r.issues ?? [], intakes: r.intakes ?? [], pages: r.pages ?? [] }))
      .finally(() => setLoading(false));
  }, [debouncedQuery, workspaceSlug]);

  const allResults: Array<SearchResult & { _category: string }> = [
    ...results.issues.map((i) => ({ ...i, _category: "Work Items" })),
    ...results.intakes.map((i) => ({ ...i, _category: "Intakes" })),
    ...results.pages.map((i) => Object.assign({}, i, { _category: "Pages" })),
  ];

  const navigate = useCallback(
    (item: SearchResult) => {
      router.push(PATH_BY_TYPE[item.type](workspaceSlug?.toString() ?? "", item));
      onClose();
    },
    [workspaceSlug, router, onClose]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, allResults.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      }
      if (e.key === "Enter" && allResults[selected]) navigate(allResults[selected]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, allResults, selected, navigate]);

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50" />
        </Transition.Child>
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-start justify-center px-4 pt-[15vh]">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-150"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-100"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="shadow-2xl w-full max-w-2xl overflow-hidden rounded-2xl bg-surface-1">
                {/* Search input */}
                <div className="flex items-center gap-3 border-b border-subtle px-4 py-3">
                  <Search className="h-5 w-5 shrink-0 text-secondary" />
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelected(0);
                    }}
                    placeholder="Buscar chamados, solicitações, páginas… (#1234-2026)"
                    className="text-15 flex-1 bg-transparent text-primary outline-none placeholder:text-tertiary"
                  />
                  {loading && (
                    <div className="border-accent-primary h-4 w-4 animate-spin rounded-full border-2 border-t-transparent" />
                  )}
                  {query && !loading && (
                    <button onClick={() => setQuery("")} className="text-tertiary hover:text-primary">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  <kbd className="hidden rounded border border-subtle px-1.5 py-0.5 text-11 text-tertiary sm:block">
                    Esc
                  </kbd>
                </div>

                {/* Results */}
                <div className="max-h-[60vh] overflow-y-auto p-2">
                  {!query && (
                    <p className="px-4 py-6 text-center text-13 text-secondary">
                      Digite para buscar chamados, solicitações, páginas da wiki, chamados legados ou identificadores de
                      sistema.
                    </p>
                  )}
                  {query && !loading && allResults.length === 0 && (
                    <p className="px-4 py-6 text-center text-13 text-secondary">
                      Nenhum resultado encontrado para &ldquo;{query}&rdquo;
                    </p>
                  )}

                  {/* Group by category */}
                  {CATEGORIES.map((category) => {
                    const items = allResults.filter((r) => r._category === category);
                    if (items.length === 0) return null;
                    const baseIdx = allResults.findIndex((r) => r._category === category);
                    return (
                      <div key={category} className="mb-2">
                        <div className="flex items-center gap-2 px-3 py-1.5">
                          {category === "Intakes" ? (
                            <Inbox className="h-3.5 w-3.5 text-tertiary" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 text-tertiary" />
                          )}
                          <span className="tracking-wider text-11 font-semibold text-tertiary uppercase">
                            {CATEGORY_LABEL[category] ?? category}
                          </span>
                          <span className="rounded-full bg-surface-2 px-1.5 text-10 font-medium text-tertiary">
                            {items.length}
                          </span>
                        </div>
                        {items.map((item, idx) => {
                          const globalIdx = baseIdx + idx;
                          return (
                            <button
                              key={item.id}
                              onClick={() => navigate(item)}
                              onMouseEnter={() => setSelected(globalIdx)}
                              className={cn(
                                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                                globalIdx === selected ? "bg-accent-primary/10" : "hover:bg-surface-2"
                              )}
                            >
                              {/* Work item identifier (e.g. SIARTW-32) */}
                              {item.project?.identifier && item.sequence_id != null && (
                                <span className="font-mono shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-10 font-semibold text-secondary">
                                  {formatNumeroNoSistema(item.project, item.sequence_id)}
                                </span>
                              )}

                              {/* Número anual e, quando for outro, o legado */}
                              <NumerosDoChamado issue={item} />

                              {/* Priority indicator */}
                              {item.priority && item.priority !== "none" && (
                                <span
                                  className={cn(
                                    "shrink-0 rounded px-1.5 py-0.5 text-10 font-semibold",
                                    PRIORITY_COLOR[item.priority] ?? ""
                                  )}
                                >
                                  {item.priority.toUpperCase()}
                                </span>
                              )}

                              {/* Name */}
                              <span className="flex-1 truncate text-13 text-primary">{item.name}</span>

                              {/* State */}
                              {item.state && <span className="shrink-0 text-11 text-tertiary">{item.state.name}</span>}

                              {/* Project name */}
                              {item.project && (
                                <span className="max-w-40 shrink-0 truncate text-11 text-tertiary">
                                  {item.project.name}
                                </span>
                              )}

                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-tertiary opacity-0 group-hover:opacity-100" />
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* Footer hint */}
                <div className="flex items-center gap-4 border-t border-subtle px-4 py-2">
                  <span className="text-11 text-tertiary">↑↓ navegar</span>
                  <span className="text-11 text-tertiary">↵ abrir</span>
                  <span className="text-11 text-tertiary">Esc fechar</span>
                  <span className="ml-auto text-11 text-tertiary">Busca com tolerância a erros habilitada</span>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  );
}
