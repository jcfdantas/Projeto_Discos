// =====================================================================
// app/layout.js  -  "A moldura de TODAS as paginas"
// =====================================================================
// No Next.js (App Router), o layout.js envolve cada pagina do site.
// Tudo que fica aqui (fontes, <html>, <body>) vale para o site inteiro.

// Importa o CSS global (cores, tamanhos, estilo dos cards...).
import './globals.css';
// next/font baixa as fontes do Google na hora do build e as hospeda junto
// com o site: carrega mais rapido e nao depende do Google em tempo real.
import { Archivo_Black, Work_Sans } from 'next/font/google';

// Fonte dos titulos: pesada, com cara de cartaz de loja de discos.
const titulos = Archivo_Black({
  subsets: ['latin'],
  weight: '400',          // essa fonte so existe em um peso
  variable: '--fonte-titulo', // vira uma variavel CSS que usamos no globals.css
});

// Fonte do texto corrido: limpa e legivel.
const texto = Work_Sans({
  subsets: ['latin'],
  variable: '--fonte-texto',
});

// "metadata" define titulo da aba do navegador e descricao para buscadores.
export const metadata = {
  title: 'Catálogo de Discos',
  description: 'A coleção de discos do meu tio.',
};

// RootLayout e um componente React. "children" e a pagina que esta sendo
// exibida (ex.: a pagina inicial ou a /admin) e entra dentro do <body>.
export default function RootLayout({ children }) {
  return (
    // lang="pt-BR" ajuda leitores de tela e tradutores.
    // As classes das fontes injetam as variaveis CSS acima.
    <html lang="pt-BR" className={`${titulos.variable} ${texto.variable}`}>
      <body>{children}</body>
    </html>
  );
}
