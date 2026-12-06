# Plataforma de Gestão Nutricional

Plataforma web para um único nutricionista administrador gerenciar seus alunos: cadastro de alunos com login próprio, planos alimentares, medidas e evolução, agendamentos e relatórios imprimíveis.

Cada aluno tem conta própria e acessa apenas os próprios dados — planos, medidas e consultas. O nutricionista (administrador) gerencia todos os alunos.

## Estrutura de pastas

```
plataforma-gestao-nutricional-codigo/
├── README.md
├── .env.example          # referência; os valores reais ficam em backend/.env e frontend/.env
├── .gitignore
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── src/              # API (Node.js + Express + Prisma)
│   ├── prisma/           # schema e migrations
│   └── .env.example
└── frontend/
    ├── Dockerfile
    ├── nginx.conf        # SPA fallback para o build de produção
    ├── src/              # React + Vite
    └── .env.example
```

## Pré-requisitos

- Node.js 20+ e npm
- PostgreSQL 16+ (apenas para rodar sem Docker; com Docker ele já vem no `docker-compose.yml`)

## Como rodar localmente

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # ajuste DATABASE_URL e JWT_SECRET
npx prisma migrate dev
npm run dev
```

A API sobe em `http://localhost:4000`.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # ajuste VITE_API_URL se necessário
npm run dev
```

O app sobe em `http://localhost:5173`.

## Variáveis de ambiente

### Backend (`backend/.env`)

| Variável | Descrição | Exemplo |
| --- | --- | --- |
| `DATABASE_URL` | URL de conexão com o PostgreSQL | `postgresql://postgres:postgres@localhost:5432/nutricao?schema=public` |
| `JWT_SECRET` | Segredo usado para assinar os tokens JWT | gere um valor longo e aleatório |
| `PORT` | Porta da API (opcional) | `4000` |
| `UPLOAD_DIR` | Pasta de uploads (opcional) | `./uploads` |

### Frontend (`frontend/.env`)

| Variável | Descrição | Exemplo |
| --- | --- | --- |
| `VITE_API_URL` | URL base da API | `http://localhost:4000` |

## Primeiro acesso

1. Com o backend rodando, crie a conta única do nutricionista administrador:

```bash
curl -X POST http://localhost:4000/api/auth/setup \
  -H "Content-Type: application/json" \
  -d '{"name": "Seu Nome", "email": "voce@email.com", "password": "senha-forte"}'
```

O endpoint `/api/auth/setup` só funciona enquanto não existir nenhum nutricionista cadastrado — depois disso ele passa a recusar novas criações.

2. Faça login no frontend com esse e-mail e senha.
3. No painel do nutricionista, cadastre o primeiro aluno informando nome, e-mail e uma senha inicial. O aluno entra com essas credenciais e pode trocar a senha depois.
4. O aluno vê apenas os próprios dados: seu plano alimentar, suas medidas e suas consultas.

## Deploy

### Frontend — Vercel

1. Importe o repositório na Vercel e selecione a pasta `frontend/` como diretório raiz (Root Directory).
2. Defina a variável de ambiente `VITE_API_URL` apontando para a URL pública do backend (ex.: a URL do serviço no Render/Railway).
3. Build Command: `npm run build`. Output Directory: `dist`.
4. Faça o deploy.
5. O arquivo `frontend/vercel.json` já vem com o rewrite de SPA (`/(.*)` → `/index.html`), para que links diretos como `/login` e `/setup` abram o app em vez de darem 404. Não remova esse arquivo.

Login único: nutricionista e aluno entram pelo mesmo formulário em `/login` (POST `/api/auth/entrar` descobre o tipo de conta pelo e-mail). O primeiro acesso (`/setup`, só por URL direta) cria a conta do nutricionista; não há credencial pré-definida.

### Backend + PostgreSQL — Render ou Railway

1. Crie um serviço PostgreSQL no Render ou no Railway e copie a `DATABASE_URL` (interna ou externa, conforme o provedor).
2. Crie um Web Service a partir do repositório, com diretório raiz `backend/`.
3. Defina as variáveis de ambiente:
   - `DATABASE_URL` — URL do PostgreSQL criado
   - `JWT_SECRET` — gere um valor longo e aleatório (não reutilize o de desenvolvimento)
   - `PORT` — conforme o provedor (o Render injeta a porta automaticamente)
4. Build Command: `npm install --include=dev && npx prisma generate && npm run build`. O `--include=dev` é obrigatório no Render: sem ele, o `npm install` pula as devDependencies (`typescript`, `@types/*`) e o `tsc` falha com `Cannot find name 'fs'`, `Could not find a declaration file for module 'express'` etc.
5. Start Command: `npx prisma migrate deploy && npm start`.
6. Faça o deploy e copie a URL pública do serviço para usar como `VITE_API_URL` no frontend.

### Alternativa — Docker

Com Docker e Docker Compose instalados, na raiz do projeto:

```bash
cp .env.example .env   # ajuste JWT_SECRET
docker compose up --build
```

- Frontend: `http://localhost:80`
- Backend: `http://localhost:4000`
- PostgreSQL: `localhost:5432`

> Em produção, troque o `JWT_SECRET` por um valor longo e aleatório e não versione o arquivo `.env`.

## Segurança e permissões

- Autenticação por JWT. Cada requisição autenticada carrega o usuário (nutricionista ou aluno).
- **Aluno só acessa os próprios dados.** Toda rota de aluno é verificada no backend: o `id` do aluno no token precisa corresponder ao recurso acessado; o nutricionista acessa os dados de todos os alunos.
- Senhas são armazenadas com hash (bcrypt). Nunca há senha em texto claro no banco.
- O endpoint de setup (`POST /api/auth/setup`) só cria a conta do nutricionista quando ainda não existe nenhuma — não é possível criar um segundo administrador por essa rota.
- O `JWT_SECRET` de produção deve ser longo, aleatório e mantido fora do repositório (veja `.env.example`).

## Impressão / PDF

Os relatórios e planos alimentares têm layout próprio para impressão. Para gerar o PDF, abra a tela desejada e use a impressão do navegador (`Ctrl/Cmd + P` ou o botão "Imprimir" da tela) — o app usa `window.print()` com estilos de impressão que removem menus e botões. Salve como PDF escolhendo "Salvar como PDF" no destino da impressora.

## O que foi verificado

### Atualização — 20 circunferências, sem massa muscular/água e densidade corporal automática (05/12/2026)

- **Circunferências: de 22 para 20 medidas.** Removidos os campos genéricos "Braço direito" e "Braço esquerdo" — ficam só o braço relaxado e o contraído de cada lado. Os campos não aparecem mais no formulário, nos detalhes, na comparação, nos gráficos nem na impressão/PDF, e a API não os aceita em avaliações novas nem os devolve nas respostas. As colunas `bracoDireito`/`bracoEsquerdo` foram **mantidas no banco** apenas para não apagar dados antigos.
- **Composição corporal: massa muscular (kg) e água corporal (%) removidas.** Não aparecem mais no formulário, nos detalhes, na comparação, nos gráficos nem na impressão/PDF, e a API não as aceita nem as devolve. As colunas `massaMuscularKg`/`aguaCorporalPct` foram **mantidas no banco** apenas para não apagar dados antigos.
- **Densidade corporal (g/cm³) — cálculo automático, com 4 casas decimais (ex.: 1,0645).** Fórmulas (detalhadas em `backend/src/utils/composicao.ts` e espelhadas em `frontend/src/lib/composition.ts`):
  - **Jackson & Pollock (7 ou 3 dobras, com idade e sexo)**: a densidade é o valor intermediário já usado para o % de gordura — quando há dobras suficientes, a densidade é essa.
  - **Sem dobras suficientes, equação inversa de Siri a partir do % de gordura**: densidade = 495 ÷ (% de gordura + 450), quando há % de gordura (manual, por bioimpedância).
  - Sem os dados necessários, a densidade fica vazia ("aguardando dados") — nenhum valor é inventado.
  - Aparece no painel de cálculo em tempo real do formulário (com fórmula e o que ainda falta), nos detalhes da avaliação (com selo **automático**), na tabela de comparação, nos gráficos de evolução (seletor de medida e gráfico fixo, com eixo próprio) e na impressão/PDF, inclusive para avaliações antigas, via o recálculo na leitura.
- **CMB/AMB/AGB passam a usar o braço relaxado como base** (na falta dele, o contraído). O campo genérico de braço não é mais usado no cálculo.
- **Migração necessária:** a nova coluna `densidadeCorporal` exige uma migração do Prisma. Com o banco no ar, rode `npx prisma migrate dev --name add-densidade-corporal` (local) ou `npx prisma migrate deploy` (produção/Docker). A migração **não apaga** as colunas dos campos removidos (braço genérico, massa muscular, água corporal, gordura visceral).

### Atualização — composição corporal calculada automaticamente (05/12/2026)

- **Cálculo automático no formulário de avaliação.** Assim que os dados necessários estão disponíveis, a composição corporal é calculada em tempo real e exibida num painel com o valor, a fórmula usada e o que ainda falta para cada indicador. Os valores calculados são salvos com a avaliação — não é preciso digitá-los.
- **Fórmulas usadas** (detalhadas em `backend/src/utils/composicao.ts` e espelhadas em `frontend/src/lib/composition.ts`):
  - **Soma das dobras** = soma das dobras cutâneas preenchidas (mm).
  - **RCQ** = cintura ÷ quadril.
  - **% de gordura** = Jackson & Pollock (1978) + Siri (1961). Protocolo de 7 dobras quando as 7 estão presentes (peitoral, axilar média, tricipital, subescapular, abdominal, suprailíaca e coxa); senão, protocolo de 3 dobras (homens: peitoral + abdominal + coxa; mulheres: tricipital + suprailíaca + coxa). Siri: % gordura = (495 ÷ densidade) − 450.
  - **% de gordura manual (bioimpedância) tem prioridade**: quando informado, é usado no lugar da estimativa por dobras.
  - **% de massa magra** = 100 − % de gordura; **massa de gordura (kg)** = peso × % de gordura ÷ 100; **massa magra (kg)** = peso − massa de gordura.
  - **CMB** = circunferência do braço − π × dobra tricipital ÷ 10 (usa o braço relaxado; na falta dele, o contraído). **AMB** = CMB² ÷ (4π) − correção de Heymsfield (10 cm² homens, 6,5 cm² mulheres). **AGB** = circunferência do braço² ÷ (4π) − AMB. Médias dos dois lados só quando os dois lados estão disponíveis.
  - **TMB** = Mifflin-St Jeor (1990): 10·peso + 6,25·altura − 5·idade + 5 (homens) ou − 161 (mulheres).
  - **Densidade corporal** — ver a atualização de 05/12/2026 acima: Jackson & Pollock, ou Siri inversa a partir do % de gordura manual. **Massa muscular (kg) e água corporal (%) foram removidas** da composição corporal (ver atualização acima) e não aparecem mais.
- **Cálculo no servidor.** O backend calcula e salva os valores ao criar/editar uma avaliação. Na leitura, avaliações antigas são recalculadas a partir dos dados brutos (dobras, circunferências, peso, idade e sexo), então passam a exibir os valores calculados sem migração de dados. Se faltar algum dado, o indicador fica vazio ("aguardando dados") — nenhum valor é inventado. Ao editar e apagar um dado necessário, o cálculo obsoleto é limpo, não mantido.
- **Detalhes, comparação, gráficos e impressão/PDF.** Os valores calculados aparecem nas avaliações (marcados com o selo **automático**; valores legados que não podem ser recalculados aparecem como **manual**), na comparação entre avaliações, nos gráficos de evolução e na impressão — inclusive para avaliações antigas, via o recálculo na leitura.
- **Limites das fórmulas.** As equações de Jackson & Pollock foram validadas para adultos (18–61 anos no protocolo original) e a estimativa por dobras é uma estimativa, não substitui métodos de referência (DEXA, pesagem hidrostática). Para sexo "Outro" não há equação de Jackson & Pollock nem de Mifflin-St Jeor aplicável — nesses casos o % de gordura manual, se informado, continua valendo, e os demais indicadores dependentes de sexo ficam aguardando dados.
- **Nenhuma migração nova é necessária** para esta atualização: nenhum campo novo foi criado no banco; o cálculo usa os dados já armazenados.

### Atualização — novas medidas da avaliação (05/12/2026)

- **Circunferências: de 14 para 22 medidas.** Adicionados: braço relaxado direito/esquerdo, braço contraído direito/esquerdo, punho direito/esquerdo e coxa proximal direita/esquerda. Os campos aparecem no formulário de avaliação, nos detalhes da avaliação (área do nutricionista e do aluno), na tabela de comparação, nos gráficos de evolução (com seletor de medida) e na impressão/PDF.
- **Composição corporal: gordura visceral removida.** Não aparece mais no formulário, nos detalhes, na comparação nem nos gráficos, e a API não a aceita em avaliações novas nem a devolve nas respostas. A coluna `gorduraVisceral` foi **mantida no banco** apenas para não apagar dados antigos — se houver um valor antigo, ele simplesmente não é exibido.
- **Composição corporal: 12 campos novos.** Percentual de massa magra, RCQ, soma das dobras, CMB direito/esquerdo e média dos dois CMB, AMB direito/esquerdo e média dos dois AMB, AGB direito/esquerdo e média dos dois AGB. Também passam a ser exibidos: massa magra (kg), que já existia no banco.
- **Formatação com até 2 casas decimais.** Peso, medidas, percentuais e diferenças agora exibem até 2 casas decimais; o RCQ usa sempre 2 casas (ex.: 0,85, e não 0,9).
- **Correção de coerência front/back.** A API passou a aceitar o formato enviado pelo frontend (campos aninhados `circumferences`/`skinfolds` e nomes em inglês) e a devolver as avaliações já serializadas nesse formato, mantendo também os campos planos em português para compatibilidade. A dobra "panturrilha" do formulário foi corrigida para "axilar média", conforme o protocolo da avaliação. O dashboard passou a devolver as avaliações recentes serializadas e os campos no formato esperado pelo frontend.

> **Migração necessária:** as novas colunas exigem uma migração do Prisma. Com o banco no ar, rode `npx prisma migrate dev --name add-novas-medidas-avaliacao` (local) ou `npx prisma migrate deploy` (produção/Docker). A migração **não apaga** a coluna de gordura visceral.

Verificado em 05/12/2026, nesta máquina, antes da entrega:

- Frontend: `npm install` (108 pacotes) e `npm run build` (`tsc -b && vite build`) — **sucesso**, gerando `dist/` (JS 668,93 kB / gzip 186,80 kB). Único aviso: chunk > 500 kB por causa do Recharts.
- Backend: `npx prisma validate` — **schema válido**; `npx prisma generate` — **Prisma Client v5.22.0 gerado**; `npx tsc --noEmit` e `npm run build` — **sucesso** (`dist/index.js`, que é exatamente o entry point usado pelo `backend/Dockerfile` e pelo script `npm start`).
- Backend (smoke test do servidor compilado): `GET /health` → `{"status":"ok"}`; `GET /api/dashboard`, `/api/students` e `/uploads/teste.pdf` sem token → `401 {"erro":"Autenticação necessária."}`.
- `docker-compose.yml`: sintaxe YAML validada (`yaml.safe_load`).

### Pendências reais (não são erros de código)

- **Prisma + rede neste ambiente:** o postinstall do `@prisma/engines` falhou com ECONNRESET ao baixar os binários do Prisma; foi contornado com `npm install --ignore-scripts` + download dos engines via `curl` e variáveis `PRISMA_*_BINARY`. Num `npm install` limpo em outra máquina com rede normal isso não deve ocorrer; se ocorrer, use o mesmo contorno.
- **`prisma migrate` não foi rodado aqui:** não havia PostgreSQL disponível nesta máquina para aplicar a migração. Rode `npx prisma migrate dev` (local) ou `npx prisma migrate deploy` (produção/Docker) com o banco no ar.
- **Builds Docker não foram testados** (as imagens só podem ser construídas com o código completo presente); o `docker-compose up --build` é o primeiro teste a fazer no deploy.
- **Recuperação de senha:** o backend gera o token e o registra (em dev, no log), mas não envia e-mail — não foi inventada nenhuma integração de e-mail. Para produção, conecte um provedor de e-mail no endpoint `forgot-password`.
- Nenhum deploy foi feito: a pasta está pronta para deploy, mas subir para Vercel/Render/Railway ainda precisa ser executado com as contas do nutricionista.
