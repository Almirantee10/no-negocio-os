insert into storage.buckets (id, name, public, file_size_limit) values ('midias', 'midias', false, 52428800) on conflict (id) do nothing;

create policy midias_sel on storage.objects for select to authenticated
  using (bucket_id = 'midias' and exists (select 1 from core.empresa_ids() e where e::text = (storage.foldername(name))[1]));
create policy midias_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'midias' and exists (select 1 from core.empresa_ids() e where e::text = (storage.foldername(name))[1] and core.tem_permissao(e, 'os.editar')));
create policy midias_upd on storage.objects for update to authenticated
  using (bucket_id = 'midias' and exists (select 1 from core.empresa_ids() e where e::text = (storage.foldername(name))[1] and core.tem_permissao(e, 'os.editar')));
create policy midias_del on storage.objects for delete to authenticated
  using (bucket_id = 'midias' and exists (select 1 from core.empresa_ids() e where e::text = (storage.foldername(name))[1] and core.tem_permissao(e, 'os.editar')));
