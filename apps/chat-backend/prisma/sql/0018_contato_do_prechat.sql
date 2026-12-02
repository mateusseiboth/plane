-- E-mail que o cliente informa no pré-chat do site. O telefone vai na coluna que
-- já existia (`client_phone`), no mesmo formato do WhatsApp; os dois pré-preenchem
-- o cadastro de Responsáveis quando o atendente cadastra ou vincula o cliente.

ALTER TABLE "chat_sessions"
  ADD COLUMN IF NOT EXISTS "client_email" TEXT;
