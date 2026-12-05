/* ==========================================================================
   BLOCO: IMPORTAÇÕES E HELPERS DE CREDENCIAIS (USUÁRIO E CPF)
   ========================================================================== */
import { supabase } from './config.js';

const AUTH_DOMAIN = 'aluno.techgym.com.br';

export function normalizeUsernameToEmail(username) {
  const cleanUser = username
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
  return `${cleanUser}@${AUTH_DOMAIN}`;
}

export function normalizeCpfPassword(cpf) {
  return cpf.replace(/\D/g, '');
}

/* ==========================================================================
   BLOCO: AUTENTICAÇÃO, VERIFICAÇÃO DE PERFIL (ROLE) E LOGOUT
   ========================================================================== */
export async function loginWithUsernameAndCpf(username, cpf) {
  const email = normalizeUsernameToEmail(username);
  const password = normalizeCpfPassword(cpf);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Usuário ou CPF inválidos. Verifique os dados com a recepção.');

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, plan_type')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    throw new Error('Perfil de usuário não encontrado no sistema.');
  }

  return { user: data.user, profile };
}

export async function checkAuth(requiredRole = null) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.replace('./index.html');
    return null;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, plan_type')
    .eq('id', session.user.id)
    .single();

  if (error || !profile) {
    await supabase.auth.signOut();
    window.location.replace('./index.html');
    return null;
  }

  if (requiredRole && profile.role !== requiredRole) {
    window.location.replace(profile.role === 'admin' ? './admin.html' : './aluno.html');
    return null;
  }

  return { session, profile };
}

export async function logout() {
  await supabase.auth.signOut();
  window.location.replace('./index.html');
}