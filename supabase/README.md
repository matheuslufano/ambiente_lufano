# Banco Supabase do Espaço de Estudo Lufano

O esquema PostgreSQL fica versionado em `migrations/`. A migração inicial representa o modelo atual: objetivo, grupos, matérias e tópicos; sessões e pausas; agenda, metas e ciclo; cadernos, flashcards, gravações e textos; perfil, atalhos e estado do PET. A migração também cria o bucket privado `study-files`.

## Criar ou ligar um projeto Supabase

1. Crie um projeto no painel Supabase e guarde a senha do banco em um gerenciador de senhas.
2. Instale/execute a CLI Supabase com um método oficial compatível com seu sistema. O arquivo `supabase/config.toml` já está preparado; não rode `supabase init` sobre ele.
3. Na pasta `lufano`, autentique a CLI e associe o identificador do projeto:

   ```powershell
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   ```

4. Confira o projeto e as migrações vinculadas antes de alterar o banco. A migração `202611080001_initial.sql` deve ser aplicada somente em um projeto vazio. Para enviar:

   ```powershell
   npx supabase db push
   ```

5. No painel do projeto, configure o provedor de e-mail em **Authentication → Providers**. Cadastre também a URL publicada e `http://localhost:5173` em **Authentication → URL Configuration** (ajuste a URL local à porta que usar).
6. Copie `.env.example` para `.env.local` e preencha a URL e a chave pública `anon` do projeto. Reinicie o servidor Vite. Nunca coloque a chave `service_role`/secret no frontend.
7. Para gerar tipos depois de aplicar o esquema:

   ```powershell
   npx supabase gen types typescript --linked --schema public > src/lib/database.types.ts
   ```

   Revise o arquivo gerado e versiona-o junto das migrações quando o cliente começar a consultar diretamente as tabelas.

## Dados e limites atuais

RLS é habilitado nas tabelas expostas. Cada linha exige `auth.uid() = user_id` (ou `id` em `profiles`); chaves estrangeiras compostas impedem associar registros a matérias de outra conta. Arquivos usam bucket privado e pastas iniciadas pelo UUID do usuário.

A aplicação já oferece cadastro e login Supabase. O avatar é enviado ao bucket privado `study-files` e seu caminho também é salvo em `profiles.avatar_path`; telas abertas recebem atualizações em tempo real. Estudos, fundos, brasões, áudio e PET permanecem locais. A migração precisa ter criado a coluna, o bucket e as políticas RLS antes de usar a sincronização do avatar. Fotos antigas salvas no IndexedDB são enviadas ao entrar quando ainda não existe avatar na conta.

A confirmação de e-mail está desativada no projeto de produção `ambiente_lufano`; novas contas recebem sessão imediatamente. O remetente padrão da Supabase ainda limita e-mails de recuperação de senha a 2 por hora e só envia para endereços autorizados da equipe. Para recuperação de senha em produção, configure SMTP próprio. Consulte [limites de Auth](https://supabase.com/docs/guides/auth/rate-limits) e [SMTP personalizado](https://supabase.com/docs/guides/auth/auth-smtp).

Esta migração substitui o rascunho anterior, que estava documentado como não aplicado. Se você já a executou manualmente ou o projeto remoto contém tabelas, faça backup e compare o esquema/histórico antes de aplicar; não apague tabelas para resolver divergências.

Comandos oficiais e referências: [migrações de banco](https://supabase.com/docs/guides/deployment/database-migrations), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [geração de tipos](https://supabase.com/docs/guides/api/rest/generating-types).
