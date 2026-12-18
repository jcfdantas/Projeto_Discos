'use client';
// =====================================================================
// app/admin/page.js  -  A AREA DO DONO (login + cadastrar + apagar)
// =====================================================================
// URL: /admin. E um Client Component porque tem muita interacao:
// login, camera, previa da foto, formularios e botoes.
//
// FLUXO DE CADASTRO:
//  1. Tio escolhe/tira a foto
//  2. Reduzimos a foto no celular (menor = mais rapido e cabe no limite da Vercel)
//  3. Enviamos para /api/identificar -> Gemini devolve banda e album
//  4. Tio CONFIRMA ou corrige os nomes (a IA pode errar)
//  5. Salvamos: foto no Storage + dados na tabela "discos"

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

// ---------------------------------------------------------------------
// FUNCOES AUXILIARES (ficam fora do componente: nao dependem do estado)
// ---------------------------------------------------------------------

// Reduz a foto para no maximo 1024px no lado maior e comprime em JPEG.
// POR QUE? Fotos de celular tem 3-8 MB, e a Vercel limita o corpo de uma
// requisicao a ~4,5 MB. Alem disso, a IA le a capa perfeitamente em 1024px
// e o site carrega muito mais rapido.
async function reduzirImagem(arquivo, ladoMaximo = 1024) {
  // createImageBitmap decodifica o arquivo (e ja corrige a rotacao do celular).
  const bitmap = await createImageBitmap(arquivo);
  // escala = quanto precisamos encolher (nunca aumenta: o 1 limita).
  const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
  // Um <canvas> invisivel funciona como "folha de desenho" no tamanho novo.
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  // Desenhamos a foto original nessa folha menor.
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // Exportamos como JPEG com qualidade 0.8 (80%). Retorna uma Promise de Blob
  // (um "arquivo na memoria"), por isso o new Promise em volta do callback.
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
}

// Converte o Blob em texto base64, formato que cabe dentro de um JSON.
function blobParaBase64(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    // readAsDataURL gera "data:image/jpeg;base64,AAAA...". Pegamos so o que
    // vem depois da virgula (os dados em si).
    leitor.onload = () => resolve(leitor.result.split(',')[1]);
    leitor.onerror = reject;
    leitor.readAsDataURL(blob);
  });
}

// ---------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ---------------------------------------------------------------------
export default function Admin() {
  // ----- ESTADOS (a "memoria" da tela; ao mudar, a tela se redesenha) -----
  const [sessao, setSessao] = useState(null);        // dados do login (null = deslogado)
  const [carregando, setCarregando] = useState(true); // verificando se ja ha login salvo
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erroLogin, setErroLogin] = useState('');

  const [discos, setDiscos] = useState([]);           // lista exibida em "Seus discos"
  const [imagem, setImagem] = useState(null);         // foto reduzida (Blob)
  const [previa, setPrevia] = useState('');           // URL temporaria para mostrar a foto
  const [banda, setBanda] = useState('');             // campo "Banda"
  const [album, setAlbum] = useState('');             // campo "Album"
  const [status, setStatus] = useState('');           // mensagem de progresso/erro
  const [ocupado, setOcupado] = useState(false);      // true enquanto identifica/salva

  // ----- LOGIN: descobrir se ja existe sessao e ficar "escutando" mudancas -----
  // useEffect com [] roda UMA vez, quando a pagina abre.
  useEffect(() => {
    // O Supabase guarda o login no navegador; aqui lemos se ja existe.
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setCarregando(false);
    });
    // Avisa quando o usuario entra ou sai, atualizando a tela na hora.
    const { data: ouvinte } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSessao(novaSessao);
    });
    // Funcao de limpeza: para de escutar quando sai da pagina.
    return () => ouvinte.subscription.unsubscribe();
  }, []);

  // Sempre que o login mudar, recarrega a lista de discos.
  useEffect(() => {
    if (sessao) carregarDiscos();
  }, [sessao]);

  async function carregarDiscos() {
    const { data } = await supabase.from('discos').select('*').order('criado_em', { ascending: false });
    setDiscos(data || []);
  }

  async function entrar(e) {
    e.preventDefault(); // impede o formulario de recarregar a pagina
    setErroLogin('');
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) setErroLogin('E-mail ou senha incorretos.');
  }

  async function sair() {
    await supabase.auth.signOut();
  }

  // ----- PASSO 1+2+3: usuario escolheu uma foto -----
  async function aoEscolherFoto(e) {
    const arquivo = e.target.files[0];
    if (!arquivo) return;

    setBanda('');
    setAlbum('');
    setOcupado(true);
    setStatus('Preparando a foto...');

    try {
      const reduzida = await reduzirImagem(arquivo);
      setImagem(reduzida);
      setPrevia(URL.createObjectURL(reduzida));

      // NOVO: pega o token atualizado na hora
      const { data: atual } = await supabase.auth.getSession();
      const token = atual.session?.access_token;
      if (!token) {
        setStatus('Sua sessão expirou. Entre novamente.');
        setOcupado(false);
        return;
      }

      setStatus('Identificando o disco com IA...');
      const base64 = await blobParaBase64(reduzida);

      const resp = await fetch('/api/identificar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`, // NOVO: era sessao.access_token
        },
        body: JSON.stringify({ imagem: base64, mimeType: 'image/jpeg' }),
      });
      const dados = await resp.json();

      // NOVO: sessão vencida
      if (resp.status === 401) {
        setStatus('Sua sessão expirou. Entre novamente.');
        setOcupado(false);
        return;
      }

      if (!resp.ok) {
        setStatus(dados.erro || 'Não foi possível identificar. Digite o nome abaixo.');
      } else {
        setBanda(dados.banda);
        setAlbum(dados.album);
        setStatus(
          dados.banda || dados.album
            ? 'Confira os nomes abaixo e corrija se precisar.'
            : 'Não reconheci esta capa. Digite o nome abaixo.'
        );
      }
    } catch {
      setStatus('Algo deu errado com a foto. Tente novamente.');
    }
    setOcupado(false);
  }

  // ----- PASSO 5: salvar o disco -----
  async function salvar(e) {
    e.preventDefault();
    if (!imagem || !banda.trim() || !album.trim()) {
      setStatus('Preencha banda e álbum antes de salvar.');
      return;
    }
    setOcupado(true);
    setStatus('Salvando...');
    const { data: existente } = await supabase
      .from('discos')
      .select('id')
      .ilike('banda', banda.trim())
      .ilike('album', album.trim())
      .limit(1);
    if (existente?.length && !confirm('Esse disco já está cadastrado. Cadastrar mesmo assim?')) {
      setStatus('');
      setOcupado(false);
      return;
    }
    // Nome unico para o arquivo (evita que uma foto sobrescreva outra).
    const caminho = `${crypto.randomUUID()}.jpg`;

    // 5a) Envia a foto para o bucket "capas" do Storage.
    const { error: erroUpload } = await supabase.storage
      .from('capas')
      .upload(caminho, imagem, { contentType: 'image/jpeg' });
    if (erroUpload) {
      setStatus('Erro ao enviar a foto.');
      setOcupado(false);
      return;
    }

    // 5b) Pega o endereco publico da foto recem-enviada.
    const { data: publico } = supabase.storage.from('capas').getPublicUrl(caminho);

    // 5c) Grava a linha na tabela "discos".
    const { error: erroInsert } = await supabase.from('discos').insert({
      banda: banda.trim(),
      album: album.trim(),
      foto_path: caminho,
      foto_url: publico.publicUrl,
    });
    if (erroInsert) {
      setStatus('Erro ao salvar o disco.');
      setOcupado(false);
      return;
    }

    // Deu certo: limpa o formulario e atualiza a lista.
    setImagem(null);
    setPrevia('');
    setBanda('');
    setAlbum('');
    setStatus('Disco salvo!');
    setOcupado(false);
    carregarDiscos();
  }

  // Cancelar o cadastro em andamento
  function cancelar() {
    setImagem(null);
    setPrevia('');
    setBanda('');
    setAlbum('');
    setStatus('');
  }

  // ----- APAGAR -----
  async function apagar(disco) {
    if (!confirm(`Apagar "${disco.album}" de ${disco.banda}?`)) return;
    const { error } = await supabase.from('discos').delete().eq('id', disco.id);
    if (error) {
      setStatus('Não foi possível apagar o disco. Tente de novo.');
      return;
    }
    // Se a foto falhar em sair do Storage, o disco já sumiu da lista: sobra só um arquivo solto
    await supabase.storage.from('capas').remove([disco.foto_path]);
    setStatus('Disco apagado.');
    carregarDiscos();
  }

  // ---------------------------------------------------------------------
  // O QUE APARECE NA TELA (JSX = HTML dentro do JavaScript)
  // ---------------------------------------------------------------------
  if (carregando) return <main className="pagina"><p>Carregando...</p></main>;

  // TELA 1: nao logado -> formulario de login
  if (!sessao) {
    return (
      <main className="pagina">
        <Link href="/" className="link-voltar">Voltar ao catálogo</Link>
        <form className="painel" onSubmit={entrar} style={{ marginTop: 20 }}>
          <h2>Área do dono</h2>
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label htmlFor="senha">Senha</label>
          <input id="senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          {erroLogin && <p className="erro" style={{ marginTop: 12 }}>{erroLogin}</p>}
          <button className="botao" type="submit">Entrar</button>
        </form>
      </main>
    );
  }

  // TELA 2: logado -> cadastro + lista com botao de apagar
  return (
    <main className="pagina">
      <div className="topo-admin">
        <Link href="/" className="link-voltar">Ver catálogo público</Link>
        <button className="botao secundario" style={{ margin: 0 }} onClick={sair}>Sair</button>
      </div>

      <form className="painel" onSubmit={salvar}>
        <h2>Cadastrar disco</h2>

        {/* Sem o atributo "capture", o celular oferece camera OU galeria. */}
        <label htmlFor="foto">Foto da capa</label>
        <input id="foto" type="file" accept="image/*" onChange={aoEscolherFoto} disabled={ocupado} />

        {previa && <img className="previa" src={previa} alt="Previa da capa escolhida" />}
        {status && <p className="aviso" role="status">{status}</p>}

        {/* Os campos so aparecem depois que ha uma foto */}
        {imagem && (
          <>
            <label htmlFor="banda">Banda</label>
            <input id="banda" type="text" value={banda} onChange={(e) => setBanda(e.target.value)} />
            <label htmlFor="album">Álbum</label>
            <input id="album" type="text" value={album} onChange={(e) => setAlbum(e.target.value)} />
            <button className="botao" type="submit" disabled={ocupado}>Salvar disco</button>
            <button className="botao secundario" type="button" onClick={cancelar} disabled={ocupado}>Cancelar</button>
          </>
        )}
      </form>

      <h2 style={{ fontFamily: 'var(--fonte-titulo)', marginBottom: 16 }}>Seus discos ({discos.length})</h2>
      <ul className="grade">
        {discos.map((d) => (
          <li key={d.id} className="disco">
            <img className="capa" src={d.foto_url} alt={`Capa de ${d.album}`} loading="lazy" style={{ aspectRatio: '1/1' }} />
            <p className="disco-album">{d.album}</p>
            <p className="disco-banda">{d.banda}</p>
            <button className="botao perigo" onClick={() => apagar(d)}>Apagar</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
