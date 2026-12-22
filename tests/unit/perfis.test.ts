import { describe, expect, it } from 'vitest';
import { diferencas, padraoDoPerfil, perfilDe, validaCriacao, valorPermissao } from '../../src/lib/perfis';
describe('perfis e permissões', () => {
  it('perfil derivado', () => { expect(perfilDe('tecnico', true)).toBe('tecnico'); expect(perfilDe('gestor', true)).toBe('admin_tecnico'); expect(perfilDe('gestor', false)).toBe('administrador'); });
  it('padrões', () => { expect(padraoDoPerfil('tecnico')['os.criar']).toBeUndefined(); expect(padraoDoPerfil('administrador')['financeiro.ver']).toBe(true); });
  it('valor considera extras sobre o padrão', () => { expect(valorPermissao('tecnico', {}, 'os.criar')).toBe(false); expect(valorPermissao('tecnico', { 'os.criar': true }, 'os.criar')).toBe(true); expect(valorPermissao('administrador', { 'financeiro.ver': false }, 'financeiro.ver')).toBe(false); });
  it('diferenças só do que muda', () => { expect(diferencas('tecnico', { 'os.criar': true, 'os.editar': true, 'os.concluir': false })).toEqual({ 'os.criar': true, 'os.concluir': false }); });
  it('validação de criação', () => {
    const ok = { nome: 'João Silva', login: 'joao.silva', senha: 'Senha1234', confirma: 'Senha1234', email: '' };
    expect(validaCriacao(ok)).toBeNull(); expect(validaCriacao({ ...ok, login: 'J' })).toMatch(/Login/); expect(validaCriacao({ ...ok, senha: 'abc', confirma: 'abc' })).toMatch(/8 caracteres/);
    expect(validaCriacao({ ...ok, confirma: 'x' })).toMatch(/confirmação/); expect(validaCriacao({ ...ok, email: 'a@' })).toMatch(/E-mail/);
  });
});
