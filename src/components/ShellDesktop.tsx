import { MENU } from '../lib/menuCores';
import { corSobre } from '../lib/cores';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useNotificacoes } from '../lib/queries/equipe';
import { useMenu } from '../lib/useMenu';
import { itemAtivo } from '../lib/navegacao';
import { useTheme } from '../lib/useTheme';
import { useLayout } from '../lib/useLayout';
import { definirTemaLocal, useTemaLocal, useMarca } from '../lib/marca';
import { ACOES } from './CriacaoRapida';
import { LISTA_ATALHOS, resolverAtalho } from '../lib/atalhos';

// Estrutura do computador (>= 1024 px): menu lateral fixo e recolhível, cabeçalho com busca, ações rápidas, notificações e tema.
export function ShellDesktop({ children }: { children: React.ReactNode }) {
  const t = useTheme(); const L = useLayout(); const { empresa, pode, sair, session } = useSessao(); const { grupos } = useMenu(); const pathname = usePathname(); const params = useGlobalSearchParams() as any;
  const [fechados, setFechados] = useState<string[]>(() => { try { return JSON.parse((globalThis as any).localStorage?.getItem('menu_fechados') ?? '[]'); } catch { return []; } });
  const alternaGrupo = (g: string) => setFechados((l) => { const n = l.includes(g) ? l.filter((x) => x !== g) : [...l, g]; try { (globalThis as any).localStorage?.setItem('menu_fechados', JSON.stringify(n)); } catch { /* sem armazenamento */ } return n; });
  const [recolhido, setRecolhidoEstado] = useState<boolean>(() => { try { return (globalThis as any).localStorage?.getItem('menu_recolhido') === '1'; } catch { return false; } });
  const setRecolhido = (v: boolean) => { setRecolhidoEstado(v); try { (globalThis as any).localStorage?.setItem('menu_recolhido', v ? '1' : '0'); } catch { /* sem armazenamento */ } };
  const [aberto, setAberto] = useState<null | 'criar' | 'notif' | 'busca'>(null); const [busca, setBusca] = useState('');
  const [ajuda, setAjuda] = useState(false); const buscaRef = useRef<any>(null); const seqG = useRef<any>({ ativo: false, t: 0 });
  // Atalhos de teclado (computador): ver src/lib/atalhos.ts. Teclas simples só valem fora de campos de texto.
  const rotasMenu = grupos.flatMap((g) => g.itens.map((i) => i.rota).filter(Boolean)) as string[];
  useEffect(() => {
    const d = (globalThis as any).document; if (!d?.addEventListener) return;
    const h = (e: any) => {
      const el = e.target; const tag = String(el?.tagName ?? '').toLowerCase(); const digitando = tag === 'input' || tag === 'textarea' || tag === 'select' || !!el?.isContentEditable;
      const ativo = seqG.current.ativo && Date.now() - seqG.current.t < 1500;
      const r = resolverAtalho({ key: e.key, ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey, shift: e.shiftKey, digitando }, ativo);
      seqG.current = { ativo: r.aguardandoG, t: Date.now() };
      const a = r.acao; if (!a) return;
      if (a.tipo === 'fechar') { setAjuda(false); setAberto(null); return; }
      if (a.tipo === 'ir' && !rotasMenu.some((x) => x === a.destino || (a.destino === '/' && x === '/(tabs)'))) return;
      e.preventDefault();
      if (a.tipo === 'recolher') setRecolhido(!recolhido);
      else if (a.tipo === 'buscar') { setAjuda(false); buscaRef.current?.focus?.(); }
      else if (a.tipo === 'criar') { setAjuda(false); setAberto('criar'); }
      else if (a.tipo === 'ajuda') setAjuda((v) => !v);
      else if (a.tipo === 'ir') { setAjuda(false); setAberto(null); router.push(a.destino as any); }
    };
    d.addEventListener('keydown', h); return () => d.removeEventListener('keydown', h);
  }, [recolhido, rotasMenu.join('|')]);
  const n = useNotificacoes(); const novas = (n.data ?? []).filter((x) => !x.lida);
  const tl = useTemaLocal(); const m = useMarca(); const escuro = t.bg === '#0A0A0A'; void tl; void m;
  const larg = recolhido ? 72 : 272; const ir = (r: string) => { setAberto(null); router.push(r as any); };
  const res = useQuery({ queryKey: ['busca-global', empresa?.id, busca], enabled: busca.trim().length >= 2, queryFn: async () => {
    const q = busca.trim(); const termo = q.replace(/[%_]/g, '');
    const [c, o] = await Promise.all([
      supabase.from('clientes').select('id,nome').ilike('nome', `%${termo}%`).limit(5),
      /^\d+$/.test(q) ? supabase.from('ordens_servico').select('id,numero,clientes(nome)').eq('numero', Number(q)).limit(3) : Promise.resolve({ data: [] as any[] }),
    ]);
    return { clientes: (c.data ?? []) as { id: string; nome: string }[], os: (o.data ?? []) as any[] };
  } });
  const item = (key: string, rotulo: string, icone: any, onPress: () => void, sel?: boolean, cor?: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={rotulo} testID={`menu-${key}`} onPress={onPress} {...({ title: rotulo } as any)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: recolhido ? 0 : 12, justifyContent: recolhido ? 'center' : 'flex-start', minHeight: 42, borderRadius: 10, backgroundColor: sel ? MENU.sel : 'transparent' }}>
      <Ionicons name={icone} size={20} color={sel ? MENU.verde : cor ?? MENU.texto} />
      {recolhido ? null : <Text numberOfLines={1} style={{ color: sel ? MENU.verde : cor ?? MENU.texto, fontWeight: sel ? '800' : '600', fontSize: 15, flex: 1 }}>{rotulo}</Text>}
    </Pressable>);
  const acoes = ACOES.filter((a) => !a.perm || pode(a.perm));
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: t.bg }} testID="shell-desktop">
      <View style={{ width: larg, height: '100%', borderRightWidth: 1, borderRightColor: MENU.linha, backgroundColor: MENU.fundo, paddingVertical: 14 }} testID="sidebar">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: recolhido ? 0 : 14, justifyContent: recolhido ? 'center' : 'flex-start', paddingBottom: 12 }}>
          <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: MENU.verde, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="construct" size={21} color={MENU.sobreVerde} /></View>
          {recolhido ? null : <View style={{ flex: 1 }}><Text style={{ color: MENU.texto, fontWeight: '800', fontSize: 15 }}>NO NEGÓCIO O.S.</Text><Text numberOfLines={1} style={{ color: MENU.suave, fontSize: 12 }}>{empresa?.nome}</Text></View>}
        </View>
        <ScrollView style={{ flex: 1, minHeight: 0 }} showsVerticalScrollIndicator contentContainerStyle={{ paddingHorizontal: 10, gap: 2, paddingBottom: 10 }}>
          {grupos.filter((g) => g.itens.some((i) => i.acao !== 'sair')).map((g) => { const itens = g.itens.filter((i) => i.acao !== 'sair'); const fechado = !recolhido && fechados.includes(g.categoria) && !itens.some((i) => itemAtivo(i, pathname, params)); return (
            <View key={g.categoria} style={{ marginTop: 8, gap: 2 }} testID={`grupo-${g.categoria}`}>
              {recolhido ? <View style={{ height: 1, backgroundColor: MENU.linha, marginVertical: 4 }} /> : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${fechado ? 'Expandir' : 'Recolher'} ${g.categoria}`} testID={`alternar-${g.categoria}`} onPress={() => alternaGrupo(g.categoria)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 30 }}>
                  <Text style={{ flex: 1, color: MENU.suave, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' }}>{g.categoria}</Text>
                  <Ionicons name={fechado ? 'chevron-down' : 'chevron-up'} size={14} color={MENU.suave} />
                </Pressable>)}
              {fechado ? null : itens.map((i) => item(i.id, i.nome, i.icone, () => i.rota && ir(i.rota), itemAtivo(i, pathname, params)))}
            </View>); })}
        </ScrollView>
        <View style={{ paddingHorizontal: 10, gap: 2 }}>
          {item('sair', 'Sair', 'log-out-outline', () => void sair(), false, MENU.perigo)}
          <Pressable accessibilityRole="button" accessibilityLabel={recolhido ? 'Expandir menu' : 'Recolher menu'} accessibilityState={{ expanded: !recolhido }} {...({ title: (recolhido ? 'Expandir menu' : 'Recolher menu') + ' (Ctrl+B)' } as any)} testID="recolher-menu" onPress={() => setRecolhido(!recolhido)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40, paddingHorizontal: recolhido ? 0 : 12, justifyContent: recolhido ? 'center' : 'flex-start' }}>
            <Ionicons name={recolhido ? 'chevron-forward' : 'chevron-back'} size={20} color={MENU.suave} />{recolhido ? null : <Text style={{ color: MENU.suave, fontWeight: '600' }}>Recolher menu  ·  Ctrl+B</Text>}
          </Pressable>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: t.border, backgroundColor: t.bg, zIndex: 20 }} testID="cabecalho-desktop">
          <View style={{ flex: 1, maxWidth: 460, zIndex: 30 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}>
              <Ionicons name="search" size={18} color={t.muted} />
              <TextInput ref={buscaRef} testID="busca-global" accessibilityLabel="Pesquisa global" placeholder="Pesquisar cliente ou nº da O.S." placeholderTextColor={t.muted} value={busca} onChangeText={(v) => { setBusca(v); setAberto('busca'); }} onFocus={() => setAberto('busca')}
                style={{ flex: 1, color: t.fg, fontSize: 14, outlineStyle: 'none' } as any} />
            </View>
            {aberto === 'busca' && busca.trim().length >= 2 ? <View style={{ position: 'absolute', top: 46, left: 0, right: 0, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderRadius: 12, padding: 6, gap: 2 }} testID="resultados-busca">
              {(res.data?.os ?? []).map((o: any) => <Pressable key={o.id} accessibilityRole="button" onPress={() => { setBusca(''); ir(`/os/${o.id}`); }} style={{ padding: 10 }}><Text style={{ color: t.fg }}>O.S. #{o.numero} · {o.clientes?.nome ?? '—'}</Text></Pressable>)}
              {(res.data?.clientes ?? []).map((c) => <Pressable key={c.id} accessibilityRole="button" onPress={() => { setBusca(''); ir(`/clientes/${c.id}`); }} style={{ padding: 10 }}><Text style={{ color: t.fg }}>Cliente · {c.nome}</Text></Pressable>)}
              {res.data && !res.data.os.length && !res.data.clientes.length ? <Text style={{ color: t.muted, padding: 10 }}>Nada encontrado.</Text> : null}
            </View> : null}
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ zIndex: 30 }}>
            <Pressable accessibilityRole="button" testID="criar-rapido" onPress={() => setAberto(aberto === 'criar' ? null : 'criar')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: t.primary }}>
              <Ionicons name="add" size={20} color={t.onPrimary} /><Text style={{ color: t.onPrimary, fontWeight: '800' }}>Nova</Text>
            </Pressable>
            {aberto === 'criar' ? <View style={{ position: 'absolute', top: 46, right: 0, width: 260, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderRadius: 12, padding: 6 }}>
              {acoes.map((a) => <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={a.rotulo} onPress={() => ir(a.rota)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}><Ionicons name={a.icone} size={20} color={t.primary} /><Text style={{ color: t.fg, fontWeight: '600' }}>{a.rotulo}</Text></Pressable>)}
            </View> : null}
          </View>
          <View style={{ zIndex: 30 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Notificações" testID="notificacoes-desktop" onPress={() => setAberto(aberto === 'notif' ? null : 'notif')} style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
              <Ionicons name="notifications-outline" size={20} color={t.fg} />
              {novas.length ? <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: t.danger, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: corSobre(t.danger), fontSize: 10, fontWeight: '800' }}>{novas.length}</Text></View> : null}
            </Pressable>
            {aberto === 'notif' ? <View style={{ position: 'absolute', top: 46, right: 0, width: 320, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderRadius: 12, padding: 10, gap: 6 }}>
              <Text style={{ color: t.fg, fontWeight: '800' }}>Notificações{novas.length ? ` (${novas.length} nova${novas.length > 1 ? 's' : ''})` : ''}</Text>
              {!(n.data ?? []).length ? <Text style={{ color: t.muted }}>Nenhuma notificação por enquanto.</Text> : (n.data ?? []).slice(0, 6).map((x) => (
                <Pressable key={x.id} accessibilityRole="button" onPress={() => x.os_id && ir(`/os/${x.os_id}`)}><Text style={{ color: t.fg, fontWeight: x.lida ? '400' : '700' }}>{x.titulo}{x.corpo ? ` — ${x.corpo}` : ''}</Text></Pressable>))}
              {novas.length ? <Pressable accessibilityRole="button" onPress={() => n.lerTodas.mutate()}><Text style={{ color: t.primary, fontWeight: '700' }}>Marcar como lidas</Text></Pressable> : null}
            </View> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Atalhos de teclado" testID="abrir-atalhos" onPress={() => setAjuda(true)} {...({ title: 'Atalhos de teclado (?)' } as any)} style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
            <Ionicons name="keypad-outline" size={20} color={t.fg} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={escuro ? 'Usar tema claro' : 'Usar tema escuro'} testID="alternar-tema" onPress={() => definirTemaLocal(escuro ? 'claro' : 'escuro')} style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
            <Ionicons name={escuro ? 'sunny-outline' : 'moon-outline'} size={20} color={t.fg} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '800' }}>{(empresa?.responsavel ?? session?.user.email ?? '?').slice(0, 1).toUpperCase()}</Text></View>
            {L.width >= 1200 ? <View><Text numberOfLines={1} style={{ color: t.fg, fontWeight: '700', fontSize: 13 }}>{empresa?.responsavel}</Text><Text numberOfLines={1} style={{ color: t.muted, fontSize: 12 }}>{empresa?.nome}</Text></View> : null}
          </View>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
        {ajuda ? <View testID="ajuda-atalhos" style={{ position: 'absolute', top: 70, right: 20, width: 380, maxWidth: '92%', backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderRadius: 14, padding: 16, gap: 8, zIndex: 50 } as any}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ flex: 1, color: t.fg, fontWeight: '800', fontSize: 16 }}>Atalhos de teclado</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar atalhos" testID="fechar-atalhos" onPress={() => setAjuda(false)} hitSlop={10}><Ionicons name="close" size={22} color={t.fg} /></Pressable></View>
          {LISTA_ATALHOS.map((x) => <View key={x.teclas} style={{ flexDirection: 'row', gap: 10 }}><Text style={{ width: 130, color: t.primary, fontWeight: '800', fontSize: 13 }}>{x.teclas}</Text><Text style={{ flex: 1, color: t.fg, fontSize: 13 }}>{x.descricao}</Text></View>)}
          <Text style={{ color: t.muted, fontSize: 12 }}>As teclas simples não funcionam enquanto você digita em um campo.</Text>
        </View> : null}
        {aberto ? <Pressable accessibilityLabel="Fechar menu suspenso" onPress={() => setAberto(null)} style={{ position: 'absolute', top: 60, left: 0, right: 0, bottom: 0, zIndex: 10 } as any} /> : null}
      </View>
    </View>
  );
}
