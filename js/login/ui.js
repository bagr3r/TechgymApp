/* ==========================================================================
   BLOCO: FEEDBACK DE VALIDAÇÃO INLINE E ALERTAS DE AUTENTICAÇÃO
   ========================================================================== */
export function setFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) return;
  if (message) {
    inputEl.classList.add('input-error');
    errorEl.textContent = message;
  } else {
    inputEl.classList.remove('input-error');
    errorEl.textContent = '';
  }
}

export function showAuthAlert(alertEl, message) {
  if (!alertEl) return;
  alertEl.textContent = message;
  alertEl.style.display = 'block';
}

export function hideAuthAlert(alertEl) {
  if (!alertEl) return;
  alertEl.style.display = 'none';
  alertEl.textContent = '';
}

export function setLoginButtonLoading(buttonEl, isLoading, defaultLabel = 'Entrar no Sistema') {
  if (!buttonEl) return;
  buttonEl.disabled = isLoading;
  buttonEl.textContent = isLoading ? 'Entrando...' : defaultLabel;
}

/* ==========================================================================
   BLOCO: ALTERNÂNCIA DE VISIBILIDADE DA SENHA (CPF)
   ========================================================================== */
export function initPasswordVisibilityToggle() {
  const toggleBtn = document.getElementById('toggle-password');
  const passwordInput = document.getElementById('password');
  const eyeShow = document.getElementById('eye-icon-show');
  const eyeHide = document.getElementById('eye-icon-hide');

  if (!toggleBtn || !passwordInput) return;

  toggleBtn.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    toggleBtn.setAttribute('aria-pressed', String(isHidden));
    toggleBtn.setAttribute('aria-label', isHidden ? 'Ocultar senha' : 'Mostrar senha');

    if (eyeShow && eyeHide) {
      eyeShow.style.display = isHidden ? 'none' : 'block';
      eyeHide.style.display = isHidden ? 'block' : 'none';
    }
  });
}

/* ==========================================================================
   BLOCO: BANNER NATIVO DE INSTALAÇÃO DO APLICATIVO PWA
   ========================================================================== */
export function initPwaInstallBanner() {
  let deferredInstallPrompt = null;
  const installBox = document.getElementById('pwa-install-box');
  const installBtn = document.getElementById('pwa-install-btn');

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBox) installBox.style.display = 'flex';
  });

  installBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (installBox) installBox.style.display = 'none';
  });
}