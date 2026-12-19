'use client';

import { useState } from 'react';

// Compara textos em ordem alfabética, ignorando maiúsculas e acentos
const comparar = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

export default function Catalogo({ discos }) {
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState('banda');

  const termo = busca.toLowerCase().trim();
  const filtrados = discos.filter(
    (d) =>
      d.banda.toLowerCase().includes(termo) ||
      d.album.toLowerCase().includes(termo)
  );

  // Copia a lista antes de ordenar, para não alterar a original
  const ordenados = [...filtrados].sort((a, b) => {
    if (ordem === 'album') return comparar(a.album, b.album);
    if (ordem === 'recentes') return new Date(b.criado_em) - new Date(a.criado_em);
    if (ordem === 'antigos') return new Date(a.criado_em) - new Date(b.criado_em);
    return comparar(a.banda, b.banda) || comparar(a.album, b.album);
  });

  return (
    <>
      <div className="controles">
        <input
          className="busca"
          type="search"
          placeholder="Buscar artista ou álbum"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <select
          className="ordenar"
          value={ordem}
          onChange={(e) => setOrdem(e.target.value)}
          aria-label="Ordenar discos"
        >
          <option value="banda">Artista (A a Z)</option>
          <option value="album">Álbum (A a Z)</option>
          <option value="recentes">Adicionados por último</option>
          <option value="antigos">Adicionados primeiro</option>
        </select>
      </div>

      {ordenados.length === 0 && (
        <p className="vazio">
          {discos.length === 0
            ? 'A estante ainda está vazia. Entre na área do dono para cadastrar o primeiro disco.'
            : 'Nenhum disco encontrado com esse nome.'}
        </p>
      )}

      <ul className="grade">
        {ordenados.map((d) => (
          <li key={d.id} className="disco">
            <div className="capa-wrap">
              <span className="vinil" aria-hidden="true" />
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