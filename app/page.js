// =====================================================================
// app/page.js  -  A PAGINA INICIAL (publica, so leitura)
// =====================================================================
// Este e um "Server Component": roda no SERVIDOR da Vercel, nao no celular
// do visitante. Vantagem: busca os discos no banco ANTES de enviar a pagina,
// entao ela ja chega pronta (rapida e boa para o Google indexar).

import { supabase } from '../lib/supabase';
import Catalogo from './components/Catalogo';
import Link from 'next/link';

// "force-dynamic" diz ao Next: NAO guarde esta pagina em cache.
// Sem isso, um disco novo so apareceria depois de um novo deploy.
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

// "async" porque buscar dados no banco leva tempo (usamos await).
export default async function Home() {
    // Busca todos os discos e ordena por banda, ignorando maiúsculas/minúsculas
  const { data, error } = await supabase.from('discos').select('*');
  const discos = (data || []).sort((a, b) =>
    a.banda.localeCompare(b.banda, 'pt-BR', { sensitivity: 'base' })
  );

  return (
    <main className="Discos">
      <header className="topo">
        <h1>Pingo Discos</h1>
        {/* Se existir lista, mostra a contagem; senão, 0 */}
        <p className="contagem">{discos ? discos.length : 0} discos na estante</p>
      </header>

      {/* Se o banco der erro, avisamos em vez de quebrar a pagina */}
      {error && <p className="erro">Não consegui carregar os discos. Tente de novo em instantes.</p>}

      {/* Entregamos a lista para o componente Catalogo, que cuida da busca
          e do desenho dos cards. "|| []" evita erro se vier vazio/nulo. */}
      <Catalogo discos={discos || []} />

      <footer className="rodape">
        {/* Link discreto para a area do dono */}
        <Link href="/admin">Área do Pingo</Link>
      </footer>
    </main>
  );
}
