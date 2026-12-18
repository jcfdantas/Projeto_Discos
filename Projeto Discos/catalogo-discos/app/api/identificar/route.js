// =====================================================================
// app/api/identificar/route.js  -  O "BACKEND": identifica a capa com IA
// =====================================================================
// Por que isso existe? A chave do Gemini e SECRETA. Se o navegador chamasse
// o Gemini direto, qualquer visitante poderia copiar a chave (F12) e gastar
// seu limite. Entao o fluxo e:
//
//   celular --foto--> ESTA ROTA (servidor, tem a chave) --foto--> Gemini
//   celular <--JSON-- ESTA ROTA <------ resposta ---------------- Gemini
//
// Este arquivo vira o endereco  POST /api/identificar  automaticamente
// (o Next.js usa o nome das pastas como URL).

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Instrucao enviada ao Gemini junto com a foto. Pedimos SOMENTE JSON para
// conseguirmos ler a resposta com JSON.parse sem gambiarra.
const PROMPT = `Você é um especialista em discos (vinil, CD, fita).
Observe a foto da capa e identifique o nome da banda/artista e o título do álbum.
Responda SOMENTE com um JSON neste formato, sem texto extra:
{"banda": "nome da banda", "album": "título do álbum"}
Se não conseguir identificar com segurança, use string vazia no campo desconhecido. Não invente.`;

// Next.js chama esta funcao quando chega um POST. "async" pois usa await.
export async function POST(request) {
  // ---------- PASSO 1: QUEM ESTA PEDINDO? (autenticacao) ----------
  // O navegador manda o "crachá" (token de login) no cabecalho Authorization,
  // no formato "Bearer <token>". Tiramos o prefixo "Bearer " para sobrar o token.
  const cabecalho = request.headers.get('authorization') || '';
  const token = cabecalho.replace('Bearer ', '');

  // Sem token = visitante anonimo. Barramos com 401 (nao autorizado).
  if (!token) {
    return NextResponse.json({ erro: 'Faça login para usar esta função.' }, { status: 401 });
  }

  // Perguntamos ao Supabase se o token e valido e de quem e.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const { data, error: erroAuth } = await supabase.auth.getUser(token);
  if (erroAuth || !data?.user) {
    return NextResponse.json({ erro: 'Sessão inválida. Entre novamente.' }, { status: 401 });
  }
  // Se chegou aqui, e o seu tio. Sem essa checagem, qualquer um da internet
  // poderia usar sua cota do Gemini chamando /api/identificar.

  // ---------- PASSO 2: LER O QUE O CELULAR ENVIOU ----------
  // O corpo da requisicao e um JSON com a imagem em base64 (texto que
  // representa os bytes da foto) e o tipo do arquivo (ex.: image/jpeg).
  let corpo;
try {
  corpo = await request.json();
} catch {
  return NextResponse.json({ erro: 'Requisição inválida.' }, { status: 400 });
}
const { imagem, mimeType } = corpo;
if (!imagem) {
  return NextResponse.json({ erro: 'Nenhuma imagem enviada.' }, { status: 400 });
}
// base64 de ~4,5 MB tem ~6 milhões de caracteres
if (imagem.length > 6_000_000) {
  return NextResponse.json({ erro: 'Foto muito grande.' }, { status: 413 });
}


  // ---------- PASSO 3: CHAMAR O GEMINI ----------
  // Modelo configuravel por variavel de ambiente; se nao houver, usa o flash.
  const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

  const resposta = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      // A chave secreta vai aqui, no SERVIDOR. Nunca chega ao navegador.
      'x-goog-api-key': process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [
        {
          // "parts" = pedacos da mensagem: primeiro o texto, depois a imagem.
          parts: [
            { text: PROMPT },
            { inline_data: { mime_type: mimeType || 'image/jpeg', data: imagem } },
          ],
        },
      ],
      generationConfig: {
        // Obriga o Gemini a responder em JSON valido.
        responseMimeType: 'application/json',
        // Temperatura baixa = respostas mais consistentes, menos "criativas".
        temperature: 0.1,
      },
    }),
  });

  // Tratamento de erros do Gemini, com mensagens que o seu tio entende.
  if (!resposta.ok) {
    // 429 = estourou o limite do plano gratuito (ex.: 10 por minuto).
    if (resposta.status === 429) {
      return NextResponse.json(
        { erro: 'Muitas fotos em pouco tempo. Espere 1 minuto e tente de novo.' },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { erro: 'A IA não respondeu. Digite o nome manualmente.' },
      { status: 502 }
    );
  }

  // ---------- PASSO 4: EXTRAIR O RESULTADO ----------
  const json = await resposta.json();
  // O texto da resposta fica neste caminho dentro do JSON do Gemini.
  // O "?." evita erro se algum nivel nao existir.
  const texto = json.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

  let resultado = {};
  try {
    // Remove cercas de markdown (```json) caso o modelo as coloque, e converte
    // o texto em objeto JavaScript.
    resultado = JSON.parse(texto.replace(/```json|```/g, '').trim());
  } catch {
    // Se vier algo ilegivel, devolvemos campos vazios: o tio digita a mao.
    resultado = {};
  }

  // Devolvemos so o que o site precisa, sempre como texto.
  return NextResponse.json({
    banda: String(resultado.banda || ''),
    album: String(resultado.album || ''),
  });
}
