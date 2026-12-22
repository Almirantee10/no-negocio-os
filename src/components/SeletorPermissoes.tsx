import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { GRUPOS_PERMISSOES, PERFIS, padraoDoPerfil, valorPermissao, type Perfil } from '../lib/perfis';
import { Texto } from './ui';

export function SeletorPerfil({ valor, onChange }: { valor: Perfil; onChange: (p: Perfil) => void }) {
  const t = useTheme();
  const icone = { administrador: 'shield-checkmark-outline', tecnico: 'construct-outline', admin_tecnico: 'person-circle-outline' } as const;
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 17 }}>Perfil de acesso</Text>
      {PERFIS.map((p) => { const ativo = p.id === valor; return (
        <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Perfil ${p.nome}`} testID={`perfil-${p.id}`} onPress={() => onChange(p.id)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: ativo ? t.primary : t.border, backgroundColor: t.card }}>
          <Ionicons name={icone[p.id]} size={26} color={ativo ? t.primary : t.fg} />
          <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{p.nome}</Text><Text style={{ color: t.muted }}>{p.desc}</Text></View>
          <Ionicons name={ativo ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={ativo ? t.primary : t.muted} />
        </Pressable>); })}
    </View>
  );
}

// Permissões por categoria. `extras` guarda só o que foi alterado em relação ao padrão do perfil.
export function SeletorPermissoes({ perfil, extras, onChange, ehDono }: { perfil: Perfil; extras: Record<string, boolean>; onChange: (e: Record<string, boolean>) => void; ehDono: boolean }) {
  const t = useTheme(); const pad = padraoDoPerfil(perfil);
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 17 }}>Permissões de acesso</Text>
      <Texto muted>Começam pelo padrão do perfil escolhido. Ajuste o que for necessário: o servidor aplica cada uma.</Texto>
      {GRUPOS_PERMISSOES.filter((g) => !g.soDono || ehDono).map((g) => (
        <View key={g.grupo} style={{ gap: 6 }}>
          <Text style={{ color: t.muted, fontWeight: '700' }}>{g.grupo}</Text>
          {g.itens.map(([k, nome]) => { const on = valorPermissao(perfil, extras, k); return (
            <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={nome} testID={`perm-${k}`}
              onPress={() => { const novo = { ...extras, [k]: !on }; if ((pad[k] === true) === novo[k]) delete novo[k]; onChange(novo); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
              <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? t.primary : t.muted} />
              <Text style={{ color: t.fg, fontSize: 16, flex: 1 }}>{nome}</Text>
            </Pressable>); })}
        </View>))}
    </View>
  );
}
