import { cn } from "@plane/utils";

type Props = { className?: string };

/** A etiqueta do chamado devolvido à Qualidade: reaberto ou "Não atendido". */
export function EtiquetaDevolvido({ className }: Props) {
  return (
    <span
      className={cn(
        "shrink-0 rounded bg-danger-subtle px-1.5 py-0.5 text-10 font-semibold text-danger-primary",
        className
      )}
    >
      Devolvido
    </span>
  );
}
