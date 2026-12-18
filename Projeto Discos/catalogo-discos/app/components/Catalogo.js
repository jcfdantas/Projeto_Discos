'use client';
// =====================================================================
// app/components/Catalogo.js  -  A grade de capas com busca
// =====================================================================
// 'use client' (linha 1) transforma este em "Client Component": roda no
// navegador do visitante. Precisamos disso porque a busca e INTERATIVA
// (reage a cada letra digitada), e isso exige useState.
//
// Divisao de trabalho (arquitetura):
//   page.js (servidor)  -> busca dados
//   Catalogo.js (client)-> interatividade
// Cada um faz so o que sabe fazer melhor.

import { useState } from 'react';

// Recebe "discos" como propriedade (props) vinda do page.js.
export default function Catalogo({ discos }) {
  // useState guarda o texto da busca. "busca" e o valor atual,
  // "setBusca" e a funcao que o altera. Comeca vazio ('').
  const [busca, setBusca] = useState('');

  // Filtra a lista: mantem so discos cujo nome da banda OU do album
  // contenha o texto digitado. toLowerCase() ignora maiusculas/minusculas.
  const termo = busca.toLowerCase().trim();
  const filtrados = discos.filter(
    (d) =>
      d.banda.toLowerCase().includes(termo) ||
      d.album.toLowerCase().includes(termo)
  );

  return (
    <>
      {/* Campo de busca. "value" + "onChange" = campo controlado pelo React:
          a cada tecla, atualizamos o estado e a lista se redesenha sozinha. */}
      <input
        className="busca"
        type="search"
        placeholder="Buscar banda ou álbum"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />

      {/* Estado vazio: orienta em vez de mostrar uma tela em branco */}
      {filtrados.length === 0 && (
        <p className="vazio">
          {discos.length === 0
            ? 'A estante ainda está vazia. Entre na área do dono para cadastrar o primeiro disco.'
            : 'Nenhum disco encontrado com esse nome.'}
        </p>
      )}

      {/* Grade de capas. .map() transforma cada disco em um card.
          "key" e obrigatorio no React: ajuda a identificar cada item da lista. */}
      <ul className="grade">
        {filtrados.map((d) => (
          <li key={d.id} className="disco">
            {/* Moldura quadrada: a capa na frente e o vinil escondido atras */}
            <div className="capa-wrap">
              <span className="vinil" aria-hidden="true" />
              {/* alt descreve a imagem para leitores de tela */}
              <img className="capa" src={d.foto_url} alt={`Capa de ${d.album}, ${d.banda}`} loading="lazy" />
            </div>
            <p className="disco-album">{d.album}</p>
            <p className="disco-banda">{d.banda}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
