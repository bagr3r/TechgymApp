/* ==========================================================================
   BLOCO: IMPORTAÇÃO DOS SUBMÓDULOS DE AUTENTICAÇÃO E INTERFACE DE LOGIN
   ========================================================================== */
import {
  isEmailIdentifier,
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
   BLOCO: ORQUESTRAÇÃO, MÁSCARA CONDICIONAL E VALIDAÇÃO DO LOGIN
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
    const cpfCheck = validateCpfField(rawPassword, rawUsername);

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

  usernameInput?.addEventListener('input', () => {
    const currentUser = usernameInput.value;
    if (!isEmailIdentifier(currentUser) && passwordInput && passwordInput.value) {
      passwordInput.value = formatCpfMask(passwordInput.value);
    }

    if (touched.username) {
      syncFormValidationState(false);
    } else {
      setFieldError(usernameInput, errUsername, '');
      const { isValid } = validateLoginInputs(currentUser, passwordInput?.value || '');
      setSubmitButtonEnabled(loginBtn, isValid);
    }
  });

  usernameInput?.addEventListener('blur', () => {
    touched.username = true;
    syncFormValidationState(false);
  });

  passwordInput?.addEventListener('input', () => {
    const currentUser = usernameInput?.value || '';

    if (!isEmailIdentifier(currentUser)) {
      passwordInput.value = formatCpfMask(passwordInput.value);
      if (passwordInput.value.length === 14) {
        touched.password = true;
      }
    }

    if (touched.password) {
      syncFormValidationState(false);
    } else {
      setFieldError(passwordInput, errPassword, '');
      const { isValid } = validateLoginInputs(currentUser, passwordInput.value);
      setSubmitButtonEnabled(loginBtn, isValid);
    }
  });

  passwordInput?.addEventListener('blur', () => {
    touched.password = true;
    syncFormValidationState(false);
  });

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