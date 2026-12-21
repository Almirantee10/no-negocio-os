# NO NEGÓCIO O.S.
Seu serviço organizado, seu negócio no controle. Ordens de serviço para autônomos e pequenas empresas de serviço (Android, iOS e web).

## Rodar
```bash
cp .env.example .env.local   # preencha URL e chave PUBLICA (anon/publishable) do Supabase
npm ci
npm run web        # desenvolvimento
npm test           # testes unitarios
npm run typecheck
npm run build:web  # gera dist/ (web)
```
## Variáveis (somente públicas)
- `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`: projeto Supabase (a chave anon é pública; a proteção está nas políticas RLS).
- `EXPO_PUBLIC_WEB_URL`: URL pública do app web (usada nos links de orçamento enviados ao cliente).
Nunca coloque a `service_role` no app. Ela só existe nas Edge Functions.

## Backend
`supabase/migrations` (0001–0012), `supabase/functions` (`portal`, `pdf`), `supabase/tests` (testes SQL).
Documentação: `docs/ARQUITETURA.md`, `docs/VALIDACAO_FASE1.md`.
