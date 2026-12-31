# Notas de leitura

App pessoal de notas de leitura (PWA): estante de livros, citações, pensamentos e fotos de página, com busca por título, autor, trecho e tema.

## Estado atual

- Login com e-mail e senha (ou link por e-mail), estante, adicionar livro (Open Library com reserva no Google Books, ou cadastro manual), nova nota e tela do livro.
- Dados no Supabase. As telas só falam com a interface `DataStore` (`src/data/store.ts`); sem as variáveis do Supabase, o app usa o navegador (`src/data/localStore.ts`).
- Banco em `supabase/migrations`: tabelas, RLS, busca por texto (`search_notes`) e bucket de fotos.

## Configuração do Supabase

1. **Banco:** rodar os arquivos de `supabase/migrations`, em ordem, no SQL Editor do projeto.
2. **Usuário único:** em Authentication → Users, criar o usuário com e-mail e senha ("Add user", com "Auto Confirm User" marcado).
3. **Fechar o cadastro:** em Authentication → Sign In / Providers, desligar "Allow new users to sign up".
4. **Endereço do app:** em Authentication → URL Configuration, pôr o endereço publicado em Site URL (necessário só para o link por e-mail).

As variáveis do frontend ficam em `.env` e são públicas (URL e chave publishable). Chaves secretas nunca entram no repositório.

## Rodar

```
npm install
npm run dev
```

`npm run build` gera a pasta `dist`, publicada no Cloudflare Pages.
