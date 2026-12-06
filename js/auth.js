/* ==========================================================================
   BLOCO: IMPORTAÇÃO DOS SUBMÓDULOS DE AUTENTICAÇÃO E INTERFACE DE LOGIN
   ========================================================================== */
import {
  normalizeUsernameToEmail,
  normalizeCpfPassword,
  validateLoginInputs
} from './login/validation.js';
import {
  setFieldError,
  showAuthAlert,
  hideAuthAlert,
  setLoginButtonLoading,
  initPasswordVisibilityToggle,
  initPwaInstallBanner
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
   BLOCO: ORQUESTRAÇÃO E EVENTOS DA TELA DE LOGIN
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
  const authAlert = document.getElementById('auth-error');
  const loginBtn = document.getElementById('login-btn');

  initPasswordVisibilityToggle();
  initPwaInstallBanner();

  usernameInput?.addEventListener('input', () => {
    setFieldError(usernameInput, errUsername, '');
    hideAuthAlert(authAlert);
  });

  passwordInput?.addEventListener('input', () => {
    setFieldError(passwordInput, errPassword, '');
    hideAuthAlert(authAlert);
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const rawUsername = usernameInput ? usernameInput.value : '';
    const rawPassword = passwordInput ? passwordInput.value : '';
    const { isValid, errors } = validateLoginInputs(rawUsername, rawPassword);

    setFieldError(usernameInput, errUsername, errors.username);
    setFieldError(passwordInput, errPassword, errors.password);

    if (!isValid) return;

    hideAuthAlert(authAlert);
    setLoginButtonLoading(loginBtn, true);

    try {
      const { profile } = await authenticateWithCredentials(rawUsername, rawPassword);
      redirectByRole(profile.role);
    } catch (err) {
      showAuthAlert(authAlert, err.message || 'Não foi possível realizar o login.');
      setLoginButtonLoading(loginBtn, false);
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