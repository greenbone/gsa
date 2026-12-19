# Manutenção do fork Suricatoos

Guia para manter a branch `rebase/suricatoos-main` do fork
`williamsouzadelima/gsa` (`origin`) sincronizada com `greenbone/gsa`
(`upstream`). A fonte de verdade é `upstream/main`.

Trabalhar na worktree de desenvolvimento (WSL: `/root/gsa-rb`), nunca no
checkout de produção.

## Rebase sobre upstream/main

1. Confirmar que não há alterações pendentes e atualizar as referências:

   ```bash
   git status --short
   git fetch upstream --prune
   git fetch origin --prune
   ```

2. Manter `main` do fork igual a `upstream/main`:

   ```bash
   git switch main
   git merge --ff-only upstream/main
   git push origin main
   ```

   Se o fast-forward falhar, parar e verificar a divergência; não forçar
   `main`.

3. Guardar uma branch de backup da série atual:

   ```bash
   git switch rebase/suricatoos-main
   git branch backup/suricatoos-main-$(date +%Y%m%d)
   ```

4. Rebasear os commits Suricatoos sobre o upstream atualizado:

   ```bash
   git rebase upstream/main
   ```

5. Em conflitos, resolver preservando os invariantes abaixo, depois:

   ```bash
   git add <ficheiro>
   git rebase --continue
   ```

   Para cancelar e voltar atrás: `git rebase --abort`.

6. Revisar o resultado, sobretudo ficheiros renomeados ou movidos no
   upstream (ex.: `Display.tsx` passou a `DisplayContainer.tsx`). Em caso
   de dúvida sobre uma perda, comparar com a branch de backup:

   ```bash
   git diff backup/suricatoos-main-AAAAMMDD -- <ficheiro>
   ```

7. Instalar dependências e correr as validações:

   ```bash
   npm ci
   npm run lint
   npm run type-check
   npm run build
   npx vitest run <ficheiros-afetados>
   npx vitest run --maxWorkers=6
   ```

   O `lint`, `type-check` e `build` têm de terminar com código 0. A suite
   completa não pode ter falhas. Confirmar também que não voltaram
   exclusões específicas de lint para esconder erros.

8. Publicar apenas a branch de rebase no fork, sem push para o upstream:

   ```bash
   git push --force-with-lease origin rebase/suricatoos-main
   ```

   Nunca usar `--force` simples. A PR atualiza-se automaticamente.

9. Verificar o workflow `Suricatoos CI`
   (`.github/workflows/suricatoos-ci.yml`) na PR contra `main`: Node 22,
   `npm ci`, lint, type-check, build e testes alterados face ao commit base.
   Este é o gate mínimo do fork. Os workflows herdados do upstream falham no
   fork por permissões e não contam para esse gate:
   - `dependency-review` falha com `Forbidden` da API do GitHub, porque o
     fork não tem permissão para rever dependências.
   - `Conventional Commits` e `Auto-merge rebase` terminam com
     `startup_failure` (`pull_request_target` sem as permissões da
     Greenbone).

   Não corrigir esses três no código nem os tratar como bloqueio. Os
   restantes workflows upstream (formatação, traduções, lint, typecheck,
   testes por versão de Node) devem passar.

10. Depois de validar a PR, remover a branch de backup quando já não for
    precisa.

## Invariantes a preservar

### Tema e marca

- Tema azul/índigo Suricatoos em `src/web/utils/theme.ts`:
  `Theme.green = #5b7cfa`, `Theme.lightGreen = #a9b8ff`,
  `Theme.darkGreen = #2a3a7a`.
- Tokens claro/escuro em `public/suricatoos-theme.css`, com contraste
  WCAG AA (texto >= 4.5:1). Botões preenchidos usam `#4864e6` com texto
  branco (`>= 4.5:1`); o acento como texto é `--sur-accent-text`.
- Fontes Inter, Space Grotesk e JetBrains Mono vêm do bundle
  `@fontsource`, sem CDN. Preservar `public/licenses/fonts-OFL-1.1.txt`.
- Logo de topo em
  `src/web/components/icon/GreenboneApplianceLogo.tsx` com
  `size={['170px', '40px']}`. O logotipo e os textos de login são
  Suricatoos. O `index.html` carrega `/suricatoos-theme.css`.

### Diálogos

- Pilha de diálogos em `Dialog.tsx` e `useIsTopDialog.ts`: ordenar pelo
  DOM dos `.mantine-Modal-root` com `data-suricatoos-dialog-id`.
- Só o diálogo de cima escurece a página (`rgba(0,0,0,0.6)`); os
  overlays dos de baixo ficam transparentes.
- Só o diálogo de cima fecha com Esc e prende o foco; ao fechar, o foco
  volta ao botão que abriu a pilha.
- Cabeçalho fixo no topo (`centered={false}`), título sem arrastar e
  largura padrão `var(--modal-size-xl)`.
- `src/web/components/dialog/SaveDialog.tsx` não define largura própria
  (`40vw`); herda a largura do `Dialog`.

### Dashboard e gráficos

- Estilos dos cartões em
  `src/web/components/dashboard/display/DisplayContainer.tsx` (raio 16px,
  sombra, `--sur-surface`/`--sur-text`, título em Space Grotesk). Não
  reaplicar estilos ao antigo `Display.tsx` removido/renomeado.
- `src/web/components/chart/DonutChart.tsx` e
  `src/web/components/chart/donut/Arc2d.tsx`: `innerRadius = 0.7` e
  `padAngle = 0.035`; cores de severidade iguais às de `Theme` e
  `--sur-sev-*`.
- `src/web/pages/cves/dashboard/CveCreatedDisplay.tsx`: `yLine` com
  `Theme.green` e `y2Line` com `Theme.lightGreen`.
- `src/web/pages/vulnerabilities/VulnerabilitiesListPage.tsx`: filtro de
  fallback `min_qod=1 sort-reverse=severity first=1`.
- `src/web/components/dashboard/display/DataDisplayIcons.tsx`: sem botão de
  exportação CSV; manter os ícones SVG/filtro/legenda com `aria-label` e
  `title`.

### Idiomas e agente

- Idiomas suportados: `en`, `es` e `pt_BR` em
  `src/gmp/locale/languages.ts`, com os catálogos ativos em
  `public/locales/`. Idioma padrão `pt_BR`, fallback `en`; o seletor de
  idioma é um botão de menu com nome acessível próprio.
- `agent-install-instructions.ts`: o endpoint só suporta inglês e alemão;
  enviar `de` quando o idioma for alemão e `en` para todos os outros.

### Testes e CI

- Manter as adaptações Suricatoos aos testes: helpers de CSS em
  `src/web/testing/suricatoos-css.ts`, leitura de regras de
  styled-components e `<style>`, e as expectativas de tema, idioma,
  diálogo e contraste em `src/web/utils/__tests__/`.
- Manter `@fontsource/**` permitido em `.oxlintrc.json` e as dependências
  no `package-lock.json`; não introduzir exceções específicas de lint em
  código ou testes.
- Testes pesados (ex.: `ActiveDirectoryPage` e `AgentListPage`) mantêm
  timeout de suite alargado (30s) e espera assíncrona de 5s para não
  falhar sob carga.
- `Suricatoos CI` é o workflow mínimo do fork. A suite completa e o build
  devem ser validados localmente antes do merge.

### Processo

- PRs da branch `rebase/suricatoos-main` têm base em `main` do fork.
- Não fazer push para `upstream`, não fazer merge automático e não alterar
  produção durante o rebase ou a validação.
