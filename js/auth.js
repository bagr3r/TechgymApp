/* ==========================================================================
   BLOCO: IMPORTAÇÃO DOS SUBMÓDULOS DE AUTENTICAÇÃO E INTERFACE DE LOGIN
   ========================================================================== */
import {
  normalizeUsernameToEmail,
  normalizeCpfPassword,
  formatCpfMask,
  validateUsernameField,
  validateCpfField,
  validateLoginInputs
} from './login/validation.js';
import {
  setFieldError,
  setSubmitButtonEnabled,
  setLoginButtonLoading,
  openUserNotFoundModal,
  initUserNotFoundModalEvents,
  initPasswordVisibilityToggle,
  initPwaInstallButton
} from './login/ui.js';
import {
  redirectByRole,
  redirectIfAuthenticated,
  authenticateWithCredentials,
  verifyProtectedRoute,
  terminateSession
} from './login/session.js';

/* ==========================================================================
   BLOCO: EXPORTS PÚBLICOS (COMPATIBILIDADE COM ADMIN.JS E STUDENT.JS)
   ========================================================================== */
export {
  normalizeUsernameToEmail,
  normalizeCpfPassword,
  authenticateWithCredentials as loginWithUsernameAndCpf,
  verifyProtectedRoute as checkAuth,
  terminateSession as logout
};

/* ==========================================================================
   BLOCO: ORQUESTRAÇÃO, MÁSCARA E VALIDAÇÃO EM TEMPO REAL DA TELA DE LOGIN
   ========================================================================== */
async function initLoginPage() {
  const loginForm = document.getElementById('login-form');
  if (!loginForm) return;

  const redirected = await redirectIfAuthenticated();
  if (redirected) return;

  document.body.style.visibility = 'visible';

  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const errUsername = document.getElementById('err-username');
  const errPassword = document.getElementById('err-password');
  const loginBtn = document.getElementById('login-btn');

  const touched = {
    username: false,
    password: false
  };

  initPasswordVisibilityToggle();
  initUserNotFoundModalEvents();
  initPwaInstallButton();

  function syncFormValidationState(forceShowErrors = false) {
    const rawUsername = usernameInput ? usernameInput.value : '';
    const rawPassword = passwordInput ? passwordInput.value : '';

    const userCheck = validateUsernameField(rawUsername);
    const cpfCheck = validateCpfField(rawPassword);

    if (forceShowErrors || touched.username) {
      setFieldError(usernameInput, errUsername, userCheck.valid ? '' : userCheck.message);
    } else {
      setFieldError(usernameInput, errUsername, '');
    }

    if (forceShowErrors || touched.password) {
      setFieldError(passwordInput, errPassword, cpfCheck.valid ? '' : cpfCheck.message);
    } else {
      setFieldError(passwordInput, errPassword, '');
    }

    setSubmitButtonEnabled(loginBtn, userCheck.valid && cpfCheck.valid);
  }

  // Validação do campo Usuário
  usernameInput?.addEventListener('input', () => {
    if (touched.username) {
      syncFormValidationState(false);
    } else {
      setFieldError(usernameInput, errUsername, '');
      const { isValid } = validateLoginInputs(usernameInput.value, passwordInput?.value || '');
      setSubmitButtonEnabled(loginBtn, isValid);
    }
  });

  usernameInput?.addEventListener('blur', () => {
    touched.username = true;
    syncFormValidationState(false);
  });

  // Máscara automática e validação do campo CPF
  passwordInput?.addEventListener('input', () => {
    passwordInput.value = formatCpfMask(passwordInput.value);

    // Se já completou os 14 caracteres da máscara, valida imediatamente mesmo antes do blur
    if (passwordInput.value.length === 14) {
      touched.password = true;
    }

    if (touched.password) {
      syncFormValidationState(false);
    } else {
      setFieldError(passwordInput, errPassword, '');
      const { isValid } = validateLoginInputs(usernameInput?.value || '', passwordInput.value);
      setSubmitButtonEnabled(loginBtn, isValid);
    }
  });

  passwordInput?.addEventListener('blur', () => {
    touched.password = true;
    syncFormValidationState(false);
  });

  // Envio do formulário somente quando Usuário e CPF estiverem válidos
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    touched.username = true;
    touched.password = true;

    const rawUsername = usernameInput ? usernameInput.value : '';
    const rawPassword = passwordInput ? passwordInput.value : '';
    const { isValid } = validateLoginInputs(rawUsername, rawPassword);

    syncFormValidationState(true);
    if (!isValid) return;

    setLoginButtonLoading(loginBtn, true);

    try {
      const { profile } = await authenticateWithCredentials(rawUsername, rawPassword);
      redirectByRole(profile.role);
    } catch {
      setLoginButtonLoading(loginBtn, false);
      syncFormValidationState(false);
      openUserNotFoundModal(rawUsername);
    }
  });
}

/* ==========================================================================
   BLOCO: INICIALIZAÇÃO SEGURA DO DOM
   ========================================================================== */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLoginPage);
} else {
  initLoginPage();
}