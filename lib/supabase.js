// =====================================================================
// lib/supabase.js  -  "A ligacao com o banco de dados"
// =====================================================================
// Este arquivo cria UM cliente do Supabase que o resto do projeto importa.
// Assim a configuracao fica em um lugar so (principio DRY: "Don't Repeat Yourself").

// Importa a funcao que cria o cliente, da biblioteca oficial do Supabase.
import { createClient } from '@supabase/supabase-js';

// Cria o cliente passando 2 informacoes:
//  1) a URL do seu projeto no Supabase
//  2) a chave "anon" (publica).
// IMPORTANTE: variaveis que comecam com NEXT_PUBLIC_ vao para o navegador.
// Isso e SEGURO aqui, porque a chave anon so faz o que as regras (RLS) do
// schema.sql permitem: todos leem, so o tio logado escreve.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
