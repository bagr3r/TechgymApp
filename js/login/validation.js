/* ==========================================================================
   BLOCO: CONSTANTES E NORMALIZAÇÃO DE CREDENCIAIS (USUÁRIO E CPF)
   ========================================================================== */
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
   BLOCO: VALIDAÇÃO DOS CAMPOS DO FORMULÁRIO DE LOGIN
   ========================================================================== */
export function validateLoginInputs(rawUsername, rawPassword) {
  const errors = {
    username: '',
    password: ''
  };

  const trimmedUser = rawUsername.trim();
  const numericCpf = normalizeCpfPassword(rawPassword);

  if (!trimmedUser) {
    errors.username = 'Informe seu usuário de acesso.';
  }

  if (!rawPassword.trim()) {
    errors.password = 'Informe sua senha (CPF).';
  } else if (numericCpf.length < 6) {
    errors.password = 'Digite o CPF válido cadastrado.';
  }

  return {
    isValid: !errors.username && !errors.password,
    errors
  };
}