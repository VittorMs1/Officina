# GestorAuto: instruções para o Claude

Responda sempre em **português**.

## Repositórios (importante)

- **Código-fonte:** `VittorMs1/Officina` (privado). O código continua sendo enviado para cá
  normalmente (commit/push na `main`).
- **Instaladores e atualizações:** `nicolsss1/gestorauto-atualizacoes` (**público**).
  **Todos os releases dos executáveis vão para este repositório**, nunca para o `Officina`.
  Ele guarda apenas os releases (o `.exe` e o `latest.json`).
- Os programas instalados buscam atualizações em
  `https://github.com/nicolsss1/gestorauto-atualizacoes/releases/latest/download/latest.json`
  (configurado em `src-tauri/tauri.conf.json`; o `scripts/release.mjs` usa `REPO = 'nicolsss1/gestorauto-atualizacoes'`).
  Não troque esses endereços.

## Produto

- O sistema é usado **só como programa instalado** (Tauri 2 + SQLite, Windows). A versão web
  (`npm run dev`, localStorage) serve apenas para desenvolvimento.

## Publicar uma nova versão

1. Aumente a versão em `package.json` e `src-tauri/Cargo.toml` (as duas iguais, ex.: `0.4.2`).
2. No Git Bash:
   ```bash
   export PATH="/c/Program Files/nodejs:$USERPROFILE/.cargo/bin:$PATH"
   npm run release -- "Resumo das novidades"
   ```
   Gera `release/vX.Y.Z/` com o instalador `.exe` e o `latest.json`.
3. Commit e push do código no `Officina`.
4. Em `nicolsss1/gestorauto-atualizacoes`, crie o release com a tag `vX.Y.Z`, anexe os
   **dois** arquivos e marque **Latest** ("Set as the latest release").

## Cuidados

- Nunca faça commit da chave de assinatura (`%USERPROFILE%\.tauri\gestorauto.key`) nem da
  pasta `release/`.
- O usuário faz os commits e pushes manualmente: só faça commit/push se ele pedir.
- Para testes, nunca use os dados reais: compile com o identificador
  `br.com.gestorauto.teste` e o atualizador desligado:
  `npx tauri build --debug --no-bundle --config '{"identifier":"br.com.gestorauto.teste","plugins":{"updater":{"active":false}}}'`.
