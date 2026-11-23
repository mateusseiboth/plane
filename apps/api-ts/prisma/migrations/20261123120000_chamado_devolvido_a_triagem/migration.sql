-- Solicitação devolvida à Qualidade (reaberta ou "Não atendido"): o chamado
-- volta com prioridade alta e fica marcado enquanto espera a triagem, para vir
-- primeiro na lista, com contorno e etiqueta.
ALTER TABLE "issues" ADD COLUMN IF NOT EXISTS "devolvido_em" TIMESTAMP(3);
