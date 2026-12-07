# GestorAuto

Sistema de gestão para oficinas mecânicas, instalado no computador da oficina (Windows).
Os dados ficam em um banco SQLite local e o programa se atualiza sozinho pelos
*releases* do repositório público `gestorauto-atualizacoes`.

## Funcionalidades

- **Ordens de serviço**: orçamento, checklist de entrada, previsão de entrega, fechamento
  com desconto, garantia e pagamento à vista ou parcelado; recibo para impressão e envio
  rápido para o WhatsApp; margem de lucro por OS.
- **Fotos na OS**: fotos de entrada (estado do veículo) e do serviço, por arquivo, arrastando,
  colando (Ctrl+V) ou pela webcam; legendas e visualização em tela cheia; **termo de entrada**
  impresso com as fotos da vistoria e campo de assinatura do cliente.
- **Estoque**: peças com custo, preço e estoque mínimo; baixa automática ao fechar OS;
  reposição integrada ao financeiro.
- **Financeiro**: entradas, saídas, contas a pagar e receber, fechamento de caixa diário
  e exportação para Excel (`.xlsx` com resumo, extrato, contas em aberto e fechamentos).
- **Clientes e veículos**.
- **Dashboard**: indicadores por período e previsão financeira (contas, OS em andamento,
  orçamentos e reposição de estoque).
- **Configurações**: dados da oficina (aparecem no recibo), usuários e senhas, tema
  claro/escuro, comissão, garantia padrão, saldo inicial do caixa, backups e atualizações.

## Tecnologias

| Parte | Tecnologia |
|---|---|
| Interface | React 19, TypeScript, Vite, Tailwind CSS v4, lucide-react |
| Programa desktop | [Tauri 2](https://tauri.app) (Rust + WebView2) |
| Banco de dados | SQLite (`tauri-plugin-sql`) |
| Atualização | `tauri-plugin-updater` + GitHub Releases (pacotes assinados) |
| Instalador | NSIS, em português, sem precisar de administrador |

## Requisitos para desenvolver

- [Node.js](https://nodejs.org) LTS
- [Rust](https://rustup.rs) (toolchain `stable-msvc`)
- Visual Studio Build Tools com a carga de trabalho **Desenvolvimento para desktop com C++**
- WebView2 (já vem no Windows 10/11)

No PowerShell (como administrador):

```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Rustlang.Rustup -e
```

## Comandos

```bash
npm install            # instala as dependências
npm run desktop:dev    # abre o programa em modo de desenvolvimento (recarrega ao salvar)
npm run dev            # só a interface no navegador (http://localhost:3000), dados no localStorage
npm run lint           # checagem de tipos (TypeScript)
npm run release -- "O que mudou"   # gera o instalador assinado de uma nova versão
```

> No navegador (`npm run dev`) o sistema usa `localStorage` e começa com dados de
> exemplo, útil para desenvolver telas. O programa instalado usa SQLite e começa vazio.

## Estrutura

```
src/
  App.tsx                 # layout, navegação e regras de negócio (OS, estoque, caixa)
  main.tsx                # inicializa o armazenamento e os serviços do desktop
  types.ts                # tipos do domínio
  components/             # telas e modais (OS, estoque, financeiro, configurações…)
  data/
    dataStore.ts          # camada única de dados: cache em memória + backup/restauração
    sqliteBackend.ts      # motor SQLite (programa instalado)
    accounts.ts           # usuários, login e senhas (PBKDF2)
    desktop.ts            # backups automáticos, backup completo e fechamento seguro (só desktop)
    photos.ts             # compressão e gravação das fotos das OS (só desktop)
    updater.ts            # verificação e instalação de atualizações (só desktop)
    mockData.ts           # dados de exemplo (apenas no modo navegador)
  utils/                  # formatação, previsão financeira, exportação Excel
src-tauri/
  src/lib.rs              # plugins, migrações do banco e comandos
  src/backups.rs          # gravação, listagem e limpeza dos backups automáticos
  src/photos.rs           # gravação, leitura e exclusão das fotos das OS
  src/full_backup.rs      # backup completo (.zip com dados e fotos) e restauração
  tauri.conf.json         # janela, instalador e configuração de atualização
  capabilities/           # permissões da janela
scripts/release.mjs       # build assinado + latest.json para o release
```

## Dados e backups

- **Banco:** `%APPDATA%\br.com.gestorauto.desktop\gestorauto.db`
- **Backups automáticos:** `%APPDATA%\br.com.gestorauto.desktop\backups`
  - um arquivo por dia, atualizado ao abrir, de hora em hora e ao fechar;
  - mantém os últimos 30 dias;
  - antes de qualquer restauração é salva uma cópia "antes de restaurar".
- **Fotos das OS:** `%APPDATA%\br.com.gestorauto.desktop\fotos` (JPEG comprimido, ~1600 px).
  O banco guarda só o nome do arquivo; as fotos **não** entram nos backups `.json`.
- **Backup manual:** Configurações → Dados do sistema → *Baixar backup* (`.json`, só dados).
- **Backup completo:** mesma tela → *Gerar backup completo*: um `.zip` na pasta Downloads
  com os dados e todas as fotos. É o que deve ir para o pendrive.
- Qualquer backup (`.json` manual ou automático, ou `.zip` completo) pode ser restaurado pela
  mesma tela. Na restauração do `.zip`, fotos que já existem no computador são mantidas.

Todo acesso a dados passa por `src/data/dataStore.ts`: os dados são carregados para a
memória na abertura e gravados em segundo plano. Para mudar o formato do banco, crie uma
**nova** migração em `src-tauri/src/lib.rs` (nunca altere uma migração já publicada).

## Usuários e senhas

- Primeiro acesso: `admin@gestorauto.com.br` / `admin123`. O programa exige a troca da
  senha logo em seguida, e a dica some da tela de login.
- Administradores cadastram a equipe em Configurações → Usuários, com senha provisória
  trocada no primeiro acesso.
- As senhas são guardadas apenas como hash (PBKDF2-SHA256 com salt).
- Sempre existe pelo menos um administrador ativo. Recomenda-se ter dois.

## Publicando uma nova versão

1. Aumente a versão em **`package.json`** e em **`src-tauri/Cargo.toml`** (as duas iguais).
2. Gere o instalador assinado:
   ```bash
   npm run release -- "Resumo das novidades"
   ```
   Os arquivos ficam em `release/vX.Y.Z/`: o instalador `.exe` e o `latest.json`.
3. Faça commit e push do código.
4. No repositório **público** de versões
   [`nicolsss1/gestorauto-atualizacoes`](https://github.com/nicolsss1/gestorauto-atualizacoes/releases/new),
   crie um release com a tag `vX.Y.Z`, anexe os **dois** arquivos e deixe marcado
   **"Set as the latest release"**.

> O código-fonte fica neste repositório (privado). Os programas instalados não têm
> acesso a ele, por isso os instaladores são publicados no repositório público, que
> guarda **apenas** os releases.

Os programas instalados encontram a nova versão ao abrir e oferecem a atualização
(também há o botão *Verificar atualizações* em Configurações).

### Chave de assinatura

As atualizações são assinadas com a chave em `%USERPROFILE%\.tauri\gestorauto.key`,
que **não** fica no repositório. A chave pública correspondente está em
`src-tauri/tauri.conf.json`.

> ⚠️ Guarde uma cópia da chave fora do computador. Sem ela, não é possível publicar
> atualizações para os programas já instalados, e todos precisariam ser reinstalados.

## Observações

- O instalador ainda não tem certificado de assinatura de código. Por isso o Windows
  mostra "Editor desconhecido" na instalação (*Mais informações → Executar assim mesmo*).
- O programa abre uma única janela: abrir de novo apenas traz a janela existente para frente.
- Os dados ficam em um único computador; não há sincronização entre máquinas.
