/* ==========================================================================
   BLOCO: FEEDBACK DE VALIDAÇÃO INLINE E ESTADO DO BOTÃO DE ENTRAR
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

export function setSubmitButtonEnabled(buttonEl, isEnabled) {
  if (!buttonEl) return;
  buttonEl.disabled = !isEnabled;
}

export function setLoginButtonLoading(buttonEl, isLoading, defaultLabel = 'Entrar no Sistema') {
  if (!buttonEl) return;
  buttonEl.disabled = isLoading;
  buttonEl.textContent = isLoading ? 'Verificando...' : defaultLabel;
}

/* ==========================================================================
   BLOCO: MODAL DE USUÁRIO NÃO CADASTRADO
   ========================================================================== */
export function openUserNotFoundModal(username) {
  const modal = document.getElementById('user-not-found-modal');
  const msgEl = document.getElementById('modal-user-not-found-msg');
  if (!modal) return;

  if (msgEl && username) {
    msgEl.textContent = `O usuário "${username.trim()}" com o CPF informado não foi encontrado no sistema. Fale com o seu instrutor ou na recepção da academia para verificar se o seu cadastro já foi realizado.`;
  }

  modal.style.display = 'flex';
}

export function closeUserNotFoundModal() {
  const modal = document.getElementById('user-not-found-modal');
  if (modal) modal.style.display = 'none';
}

export function initUserNotFoundModalEvents() {
  const modal = document.getElementById('user-not-found-modal');
  const closeBtn = document.getElementById('close-user-not-found-btn');
  const confirmBtn = document.getElementById('confirm-user-not-found-btn');

  closeBtn?.addEventListener('click', closeUserNotFoundModal);
  confirmBtn?.addEventListener('click', closeUserNotFoundModal);

  modal?.addEventListener('click', (event) => {
    if (event.target === modal) closeUserNotFoundModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && modal.style.display === 'flex') {
      closeUserNotFoundModal();
    }
  });
}

/* ==========================================================================
   BLOCO: ALTERNÂNCIA DE VISIBILIDADE DO CPF (OLHO FECHADO / OLHO ABERTO)
   ========================================================================== */
export function initPasswordVisibilityToggle() {
  const toggleBtn = document.getElementById('toggle-password');
  const passwordInput = document.getElementById('password');
  const eyeClosed = document.getElementById('eye-icon-closed');
  const eyeOpen = document.getElementById('eye-icon-open');

  if (!toggleBtn || !passwordInput) return;

  toggleBtn.addEventListener('click', () => {
    const isCurrentlyHidden = passwordInput.type === 'password';
    passwordInput.type = isCurrentlyHidden ? 'text' : 'password';

    toggleBtn.setAttribute('aria-pressed', String(isCurrentlyHidden));
    toggleBtn.setAttribute('aria-label', isCurrentlyHidden ? 'Ocultar CPF' : 'Mostrar CPF');

    if (eyeClosed && eyeOpen) {
      eyeClosed.style.display = isCurrentlyHidden ? 'none' : 'block';
      eyeOpen.style.display = isCurrentlyHidden ? 'block' : 'none';
    }
  });
}

/* ==========================================================================
   BLOCO: BOTÃO NATIVO DE INSTALAÇÃO DO APLICATIVO PWA
   ========================================================================== */
export function initPwaInstallButton() {
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('pwa-install-btn');

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn) installBtn.style.display = 'inline-flex';
  });

  installBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (installBtn) installBtn.style.display = 'none';
  });
}