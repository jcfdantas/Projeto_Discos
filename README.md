# Catálogo de Discos do Tio

Site onde o dono cadastra discos **tirando uma foto da capa** (a IA lê banda e álbum) e qualquer pessoa com o link vê a coleção.

## Arquitetura (a "lógica" do projeto)

```
 VISITANTE (qualquer um)                 DONO (login)
        |                                      |
        v                                      v
  app/page.js  (servidor)              app/admin/page.js (navegador)
  lê a tabela "discos"                  |  1. reduz a foto
        |                               |  2. envia p/ /api/identificar
        v                               v
   SUPABASE  <---------------  app/api/identificar/route.js (servidor)
   - tabela "discos"                    |  confere o login e chama o Gemini
   - bucket "capas" (fotos)             v
   - login (Auth)                  GEMINI (IA lê a capa)
```

Quem faz o quê:

| Peça | Função |
|---|---|
| **Next.js** | O site e o "backend" (rotas `/api`), tudo no mesmo projeto |
| **Supabase** | Banco de dados, armazenamento das fotos e login |
| **Gemini** | Lê a foto da capa e devolve banda + álbum |
| **Vercel** | Hospeda tudo e dá o link público |

Segurança em 3 camadas:
1. **RLS no Supabase** (`supabase/schema.sql`): todos leem, só logado escreve.
2. **Rota `/api/identificar`** exige login, senão ninguém gasta sua cota do Gemini.
3. **Chave do Gemini** fica só no servidor (sem `NEXT_PUBLIC_`).

## Estrutura de arquivos

```
catalogo-discos/
├── package.json              dependências e comandos (JSON não aceita comentários)
├── .env.example              modelo das variáveis secretas
├── supabase/schema.sql       cria tabela, bucket e regras (rodar 1x)
├── lib/supabase.js           conexão com o Supabase
└── app/
    ├── layout.js             moldura e fontes do site
    ├── globals.css           visual
    ├── page.js               página pública (servidor)
    ├── components/Catalogo.js grade + busca (navegador)
    ├── admin/page.js         login, cadastro, apagar
    └── api/identificar/route.js  chama o Gemini com segurança
```

## Passo a passo para colocar no ar

### 1. Supabase (supabase.com)
1. Crie conta e um **New project** (anote a senha do banco, mas não precisaremos dela).
2. Vá em **SQL Editor**, cole o conteúdo de `supabase/schema.sql` e clique **Run**.
3. Vá em **Authentication > Users > Add user**, crie o e-mail e senha do seu tio (marque *Auto Confirm*).
4. **Importante:** em **Authentication > Sign In / Providers**, desligue **"Allow new users to sign up"**. Assim ninguém além do seu tio consegue criar conta e escrever no catálogo.
5. Em **Project Settings > API**, copie a **Project URL** e a chave **anon** (ou *publishable*).

### 2. Gemini (aistudio.google.com)
Clique em **Get API key** > **Create API key** e copie.

### 3. Testar no seu computador
```bash
npm install
cp .env.example .env.local     # depois edite o .env.local com suas chaves
npm run dev                    # abra http://localhost:3000
```
Entre em `/admin`, faça login e cadastre um disco de teste.

### 4. Publicar na Vercel
1. Suba a pasta para um repositório no **GitHub** (o `.gitignore` já protege o `.env.local`).
2. Em vercel.com: **Add New > Project**, escolha o repositório.
3. Antes de clicar Deploy, em **Environment Variables**, cadastre as 4 variáveis do `.env.example`.
4. **Deploy**. Em ~1 minuto você recebe o link `https://algo.vercel.app`.

## Roteiro rápido para apresentar ao seu tio
1. Abra o link no celular dele: "Esta é a sua estante, qualquer pessoa vê."
2. Mostre a busca por banda.
3. Entre em **Área do dono**, tire a foto de um disco, mostre a IA preenchendo os nomes e salve.
4. Volte ao catálogo e mostre o disco novo (com o vinil saindo da capa ao passar o mouse).
5. Apague o disco de teste.

## Problemas comuns
- **"Não consegui carregar os discos"**: confira as 2 variáveis do Supabase e se rodou o `schema.sql`.
- **IA responde "Muitas fotos em pouco tempo"**: limite do plano gratuito por minuto; espere 1 minuto.
- **Erro 404 do modelo Gemini**: troque `GEMINI_MODEL` por um modelo atual listado no AI Studio.
- **Mudou variável na Vercel e nada mudou**: faça **Redeploy** (variáveis só valem em novos deploys).
- **Capas raras/sem texto**: a IA pode errar ou deixar vazio; por isso o dono sempre confirma antes de salvar.
