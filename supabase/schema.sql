-- =====================================================================
-- COMO USAR: no painel do Supabase, abra "SQL Editor", cole TUDO isto
-- e clique em "Run". Isso cria a tabela, o bucket de fotos e as regras
-- de seguranca. So precisa rodar uma vez.
-- =====================================================================

-- 1) TABELA: uma linha por disco.
create table if not exists discos (
  -- id unico gerado automaticamente (uuid = codigo aleatorio, ex: 3f2a...)
  id uuid primary key default gen_random_uuid(),
  -- nome da banda/artista e do album ("not null" = obrigatorio)
  banda text not null,
  album text not null,
  -- caminho do arquivo dentro do bucket (usado para APAGAR a foto depois)
  foto_path text not null,
  -- endereco publico da foto (usado para MOSTRAR a foto no site)
  foto_url text not null,
  -- data/hora em que o disco foi cadastrado (preenchida sozinha)
  criado_em timestamptz not null default now()
);

-- 2) SEGURANCA (RLS = Row Level Security).
-- Liga o "porteiro" da tabela: sem uma regra (policy) liberando, ninguem faz nada.
alter table discos enable row level security;

-- Regra 1: QUALQUER pessoa (mesmo sem login) pode LER os discos.
create policy "todos podem ver discos"
  on discos for select
  using (true);

-- Regra 2: so quem esta LOGADO (o seu tio) pode ADICIONAR discos.
create policy "logado pode adicionar discos"
  on discos for insert
  to authenticated
  with check (true);

-- Regra 3: so quem esta LOGADO pode APAGAR discos.
create policy "logado pode apagar discos"
  on discos for delete
  to authenticated
  using (true);

-- 3) STORAGE: o "bucket" e uma pasta na nuvem para as fotos das capas.
-- public = true significa que qualquer um pode ver a imagem pelo link.
insert into storage.buckets (id, name, public)
values ('capas', 'capas', true)
on conflict (id) do nothing;

-- Mesmas tres ideias de seguranca, agora para os arquivos de foto:
create policy "todos podem ver capas"
  on storage.objects for select
  using (bucket_id = 'capas');

create policy "logado pode enviar capas"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'capas');

create policy "logado pode apagar capas"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'capas');
