# Techgym — Sistema de Gestão de Treinos e Frequência (PWA)

Aplicação web progressiva (PWA) desenvolvida para a **Techgym Academia**, projetada para conectar instrutores e alunos sem necessidade de aplicativos nativos ou dependências pesadas. Alunos acessam suas fichas de treino divididas por dia, visualizam a numeração dos aparelhos, assistem a vídeos demonstrativos e registram presença pelo celular, enquanto instrutores gerenciam matrículas, planos, catálogo de equipamentos e fichas personalizadas.

---

## Funcionalidades Principais

### Painel Administrativo (Instrutor — Desktop & Mobile)
* **Dashboard Operacional:** Indicadores em tempo real de alunos ativos, check-ins realizados no dia, fichas montadas, distribuição percentual por tipo de plano (*Mensal, Trimestral, Semestral, Anual e Gympass/TotalPass*) e lista rápida de alunos aguardando montagem de ficha.
* **Construtor de Fichas em Lote:** Suporte às divisões *Full body, AB, ABC, ABCD e ABCDE*, nomenclatura personalizada de grupamento por dia (ex: *Treino A — Peito e Tríceps*), busca instantânea de aparelhos e importação/exportação de modelos padrão da academia.
* **Edição Segura e Histórico de Auditoria:** Alterações na ficha permanecem em memória até o clique explícito em **Salvar Ficha**, com bloqueio contra perda acidental ao trocar de aba ou fechar a página, além de um log de sessão no cabeçalho exibindo o estado **Antes → Depois** de cada modificação.
* **Gestão de Alunos:** Cadastro com validação de CPF (utilizado como senha inicial), geração de usuário único, vínculo de plano/convênio, histórico de último check-in e exclusão segura via RPC no Supabase.
* **Catálogo de Aparelhos Agrupado:** Organização automática por grupo muscular (*Peito, Costas, Ombros, Braços, Membros Inferiores e Abdômen*), busca global ou por grupo, link demonstrativo do YouTube e indicação de acessórios necessários (ex: *Halteres, Barra W, Corda*).

### Área do Aluno (Mobile-First)
* **Acesso Simplificado:** Login via usuário e CPF com persistência de sessão e suporte a instalação como aplicativo (PWA).
* **Ficha Interativa por Divisão:** Visualização clara de séries, repetições, tempo de descanso, número da máquina, acessórios obrigatórios e observações do instrutor.
* **Vídeos Demonstrativos:** Carregamento sob demanda (`youtube-nocookie.com`) para economia de dados móveis.
* **Check-in Diário:** Registro de presença integrado ao painel de frequência da academia.

---

## Arquitetura e Stack Tecnológica

* **Frontend:** HTML5, CSS3 (Tokens customizados e layout responsivo) e Vanilla JavaScript (ES6 Modules nativos, sem bundlers ou frameworks externos).
* **PWA & Cache:** `manifest.json` e `sw.js` (Service Worker com estratégia *Network-First* para assets estáticos e bypass automático para requisições da API).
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
├── css/
│   ├── global.css              # Paleta de cores, tipografia e componentes base
│   ├── login.css               # Estilos da tela de autenticação
│   ├── aluno.css               # Estilos da área do aluno
│   └── admin.css               # Estilos do painel admin, modais, log e mobile
├── js/
│   ├── config.js               # Inicialização do cliente Supabase
│   ├── auth.js                 # Controle de sessão, máscaras e verificação de role
│   ├── student.js              # Lógica da ficha do aluno, check-in e player de vídeo
│   ├── admin.js                # Orquestrador principal do painel administrativo
│   └── admin/
│       ├── ui.js               # Toasts, modais, validações inline e log de auditoria
│       ├── dashboard.js        # Cálculo de KPIs, planos e pendências de ficha
│       ├── workoutBuilder.js   # Montagem de treinos em lote, modelos e grupamentos
│       ├── students.js         # CRUD de alunos e matrículas
│       └── exercises.js        # CRUD de aparelhos agrupados por grupo muscular
└── assets/
    └── logo-techgym.png        # Identidade visual da academia