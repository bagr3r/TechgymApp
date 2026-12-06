# Techgym — Sistema de Gestão de Treinos e Frequência (PWA)

Aplicação web progressiva (**PWA**) desenvolvida para a **Techgym Academia**, projetada para conectar instrutores e alunos com velocidade, simplicidade e experiência nativa no celular, sem depender de lojas de aplicativos ou frameworks pesados.

Alunos acessam suas fichas de treino divididas por dia (`Full body` até `ABCDE`), visualizam a numeração dos aparelhos, séries, repetições, descanso, acessórios obrigatórios e assistem a vídeos demonstrativos diretamente pelo smartphone. Instrutores e administradores gerenciam alunos, planos, catálogo de equipamentos e fichas personalizadas em um painel completo para desktop e mobile.

---

## Funcionalidades Principais

### Painel Administrativo (Instrutor — Desktop & Mobile)

* **Dashboard Operacional Interativo:** Indicadores clicáveis em tempo real (**Alunos ativos**, **Alunos com ficha** e **Alunos sem ficha**) que filtram dinamicamente a listagem lateral, acompanhados do gráfico de distribuição por plano/convênio (`Mensal`, `Trimestral`, `Semestral`, `Anual`, `Gympass / Wellhub` e `TotalPass`).
* **Montagem e Visualização de Fichas:** Busca por nome do aluno, filtros por status e divisão de treino, indicador de tempo desde a criação da ficha (`Criada hoje` / `Há X dias`) e visualizador rápido (painel lateral no desktop e modal dedicado no mobile).
* **Construtor de Fichas em Lote:** Suporte às divisões `Full body`, `AB`, `ABC`, `ABCD` e `ABCDE`, rótulo personalizado de grupamento por dia (ex.: *Treino A — Peito e Tríceps*), busca instantânea de aparelhos e importação/exportação de modelos prontos.
* **Edição Segura e Histórico de Auditoria:** Alterações na ficha permanecem em memória até o salvamento explícito em lote (`Salvar Ficha`), com bloqueio de perda acidental ao fechar ou cancelar e log de atividades no cabeçalho exibindo o histórico **Antes → Depois** de cada modificação.
* **Gestão de Alunos:** Cadastro e edição em modais dedicados com validação de CPF (utilizado como senha inicial), vínculo de plano/convênio, busca em tempo real e exclusão segura no Supabase.
* **Catálogo de Aparelhos Agrupado:** Organização automática por grupamento muscular (`Peito`, `Costas`, `Pernas`, `Ombros`, `Bíceps`, `Tríceps`, `Abdômen / Core` e `Cardio`), numeração da máquina, link demonstrativo e indicação de acessórios obrigatórios.
* **Experiência Mobile Exclusiva (`<= 768px`):** Barra de navegação inferior fixa com ícones arredondados, conversão de tabelas em cards verticais sem rolagem horizontal e modais adaptados à base da tela.

### Área do Aluno (Mobile-First)

* **Acesso Simplificado:** Login via usuário e CPF com persistência de sessão e suporte à instalação como aplicativo (PWA).
* **Ficha Interativa por Divisão:** Visualização clara de séries, repetições, tempo de descanso, número da máquina, acessórios obrigatórios e observações do instrutor.
* **Vídeos Demonstrativos:** Carregamento sob demanda (`youtube-nocookie.com`) para economia de dados móveis.
* **Check-in Diário:** Registro de presença integrado ao controle de frequência da academia.

---

## Arquitetura e Stack Tecnológica

* **Frontend:** HTML5, CSS3 modularizado por responsabilidade (`@import` nativo e tokens customizados) e Vanilla JavaScript (ES6 Modules nativos, sem bundlers ou dependências externas).
* **PWA & Cache:** `manifest.json` e `sw.js` (Service Worker com estratégia **Network-First** para assets estáticos e bypass automático para chamadas da API).
* **Backend & Banco de Dados:** Supabase (PostgreSQL, Row Level Security, Supabase Auth, PostgREST e funções RPC).
* **Hospedagem & Deploy:** Vercel com integração contínua via GitHub (`vercel.json`).

---

## Estrutura de Diretórios

```text
techgym/
├── index.html                  # Tela de autenticação e redirecionamento por perfil
├── aluno.html                  # Interface mobile-first do aluno
├── admin.html                  # Painel responsivo de gestão do instrutor
├── manifest.json               # Metadados e ícones do PWA
├── sw.js                       # Service Worker (estratégia Network-First)
├── vercel.json                 # Regras de roteamento e headers na Vercel
├── STACK.md                    # Documentação técnica da arquitetura
├── .gitignore                  # Arquivos e pastas ignorados no versionamento Git
│
├── css/
│   ├── global.css              # Paleta de cores, tipografia e componentes base
│   ├── login.css               # Estilos da tela de autenticação
│   ├── aluno.css               # Estilos da área do aluno
│   ├── admin.css               # Orquestrador CSS do painel administrativo (@import)
│   └── admin/
│       ├── layout.css          # Headers, estrutura base, grid desktop e sidebar
│       ├── components.css      # Botões, inputs, formulários, tabelas e agrupamentos
│       ├── dashboard.css       # KPIs clicáveis, gráfico de planos e listas
│       ├── workouts.css        # Aba de fichas, visualizador e construtor de treino
│       ├── modals-feedback.css # Modais globais, histórico de auditoria e toasts
│       └── mobile.css          # Regras responsivas exclusivas (<= 768px)
│
├── js/
│   ├── config.js               # Inicialização do cliente Supabase
│   ├── auth.js                 # Autenticação, controle de sessão e verificação de perfil
│   ├── student.js              # Lógica da ficha do aluno, check-in e player de vídeo
│   ├── admin.js                # Orquestrador principal do painel administrativo
│   └── admin/
│       ├── ui.js               # Toasts, modais, validações inline e log de auditoria
│       ├── dashboard.js        # Cálculo de KPIs, distribuição de planos e filtros
│       ├── workoutBuilder.js   # Montagem de treinos em lote, modelos e grupamentos
│       ├── students.js         # CRUD de alunos e matrículas
│       └── exercises.js        # CRUD de aparelhos agrupados por grupo muscular
│
└── assets/
    └── logo-techgym.png        # Identidade visual da academia
```

---

## Boas Práticas de Manutenção

* **Atualização de Cache PWA (`sw.js`):** Sempre que novos arquivos HTML, CSS ou JS forem adicionados ou alterados no projeto, inclua-os na lista `APP_ASSETS` e incremente a constante `CACHE_NAME` em `sw.js` para garantir que os dispositivos instalados atualizem o cache automaticamente.
* **Deploy Contínuo (`vercel.json`):** Mantenha o arquivo `vercel.json` versionado no repositório para preservar as configurações de roteamento e cache do PWA em produção.