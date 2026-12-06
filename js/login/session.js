/* ==========================================================================
   BLOCO: IMPORTAÇÕES E REDIRECIONAMENTO POR PERFIL (ROLE)
   ========================================================================== */
import { supabase } from '../config.js';
import {
  isEmailIdentifier,
  normalizeUsernameToEmail,
  normalizeCpfPassword
} from './validation.js';

export function redirectByRole(role) {
  window.location.replace(role === 'admin' ? './admin.html' : './aluno.html');
}

/* ==========================================================================
   BLOCO: VERIFICAÇÃO DE SESSÃO ATIVA NA TELA DE LOGIN
   ========================================================================== */
export async function redirectIfAuthenticated() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) return false;

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    if (profile?.role) {
      redirectByRole(profile.role);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/* ==========================================================================
   BLOCO: AUTENTICAÇÃO VIA SUPABASE AUTH (E-MAIL ADMIN OU USUÁRIO/CPF)
   ========================================================================== */
export async function authenticateWithCredentials(username, cpf) {
  const trimmedUser = username.trim();
  const isAdminEmail = isEmailIdentifier(trimmedUser);
  const email = isAdminEmail
    ? trimmedUser.toLowerCase()
    : normalizeUsernameToEmail(trimmedUser);
  const password = isAdminEmail
    ? cpf.trim()
    : normalizeCpfPassword(cpf);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const notFoundError = new Error('USER_NOT_FOUND');
    notFoundError.code = 'USER_NOT_FOUND';
    throw notFoundError;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, plan_type')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    const notFoundError = new Error('USER_NOT_FOUND');
    notFoundError.code = 'USER_NOT_FOUND';
    throw notFoundError;
  }

  return { user: data.user, profile };
}

/* ==========================================================================
   BLOCO: GUARDA DE ROTAS PROTEGIDAS E ENCERRAMENTO DE SESSÃO (LOGOUT)
   ========================================================================== */
export async function verifyProtectedRoute(requiredRole = null) {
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
    redirectByRole(profile.role);
    return null;
  }

  return { session, profile };
}

export async function terminateSession() {
  await supabase.auth.signOut();
  window.location.replace('./index.html');
}