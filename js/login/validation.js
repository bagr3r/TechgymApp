/* ==========================================================================
   BLOCO: CONSTANTES E NORMALIZAÇÃO DE CREDENCIAIS (USUÁRIO/E-MAIL E CPF/SENHA)
   ========================================================================== */
const AUTH_DOMAIN = 'aluno.techgym.com.br';

export function isEmailIdentifier(identifier) {
  return identifier.trim().includes('@');
}

export function normalizeUsernameToEmail(username) {
  const trimmed = username.trim();
  if (isEmailIdentifier(trimmed)) {
    return trimmed.toLowerCase();
  }

  const cleanUser = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
  return `${cleanUser}@${AUTH_DOMAIN}`;
}

export function normalizeCpfPassword(cpf) {
  return cpf.replace(/\D/g, '');
}

/* ==========================================================================
   BLOCO: MÁSCARA DE CPF E VALIDAÇÃO MATEMÁTICA DOS DÍGITOS VERIFICADORES
   ========================================================================== */
export function formatCpfMask(value) {
  const digits = normalizeCpfPassword(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function isValidCpfDigits(cpf) {
  const digits = normalizeCpfPassword(cpf);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  let firstCheck = (sum * 10) % 11;
  if (firstCheck === 10) firstCheck = 0;
  if (firstCheck !== Number(digits[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(digits[i]) * (11 - i);
  }
  let secondCheck = (sum * 10) % 11;
  if (secondCheck === 10) secondCheck = 0;
  return secondCheck === Number(digits[10]);
}

/* ==========================================================================
   BLOCO: VALIDAÇÃO DO IDENTIFICADOR (NOME.SOBRENOME OU E-MAIL ADMIN) E SENHA
   ========================================================================== */
export function validateUsernameField(rawUsername) {
  const trimmed = rawUsername.trim();
  if (!trimmed) {
    return { valid: false, message: 'Informe seu usuário no formato Nome.Sobrenome.' };
  }

  // Exceção para login administrativo legado/direto via e-mail
  if (isEmailIdentifier(trimmed)) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(trimmed)) {
      return {
        valid: false,
        message: 'E-mail inválido. Verifique o endereço informado.'
      };
    }
    return { valid: true, message: '' };
  }

  // Padrão de usuário de aluno: primeiro e último nome separados por ponto (Ex: João.Silva)
  const usernamePattern = /^[A-Za-zÀ-ÖØ-öø-ÿ]{2,}\.[A-Za-zÀ-ÖØ-öø-ÿ]{2,}$/;
  if (!usernamePattern.test(trimmed)) {
    return {
      valid: false,
      message: 'Formato inválido. Use primeiro e último nome separados por ponto (Ex: João.Silva).'
    };
  }

  return { valid: true, message: '' };
}

export function validateCpfField(rawPassword, rawUsername = '') {
  const trimmed = rawPassword.trim();
  if (!trimmed) {
    return { valid: false, message: 'Informe seu CPF cadastrado.' };
  }

  // Se o identificador for e-mail de admin, aceita senha forte sem aplicar máscara/dígitos de CPF
  if (isEmailIdentifier(rawUsername)) {
    if (trimmed.length < 6) {
      return {
        valid: false,
        message: 'Informe uma senha válida.'
      };
    }
    return { valid: true, message: '' };
  }

  const digits = normalizeCpfPassword(trimmed);
  const maskPattern = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;

  if (!maskPattern.test(trimmed) || digits.length !== 11) {
    return {
      valid: false,
      message: 'CPF incompleto. Preencha os 11 números no formato 000.000.000-00.'
    };
  }

  if (!isValidCpfDigits(trimmed)) {
    return {
      valid: false,
      message: 'CPF inválido. Verifique os números digitados.'
    };
  }

  return { valid: true, message: '' };
}

export function validateLoginInputs(rawUsername, rawPassword) {
  const userResult = validateUsernameField(rawUsername);
  const cpfResult = validateCpfField(rawPassword, rawUsername);

  return {
    isValid: userResult.valid && cpfResult.valid,
    errors: {
      username: userResult.message,
      password: cpfResult.message
    }
  };
}