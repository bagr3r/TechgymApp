/* ==========================================================================
   BLOCO: UTILITÁRIOS DE SEGURANÇA (ESCAPE HTML)
   ========================================================================== */
export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ==========================================================================
   BLOCO: NOTIFICAÇÕES TOAST E MODAL DE CONFIRMAÇÃO
   ========================================================================== */
export function showToast(title, message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `techgym-toast ${type}`;
  toast.innerHTML = `
    <div class="techgym-toast-body">
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 4000);
}

export function showConfirmDialog(title, text) {
  return new Promise((resolve) => {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-modal-title');
    const textEl = document.getElementById('confirm-modal-text');
    const okBtn = document.getElementById('confirm-modal-ok');
    const cancelBtn = document.getElementById('confirm-modal-cancel');

    if (!modal || !okBtn || !cancelBtn) {
      resolve(window.confirm(text));
      return;
    }

    titleEl.textContent = title;
    textEl.textContent = text;
    modal.style.display = 'flex';

    const cleanup = (result) => {
      modal.style.display = 'none';
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
  });
}

/* ==========================================================================
   BLOCO: VALIDAÇÃO DE FORMULÁRIOS E MÁSCARAS (CPF / USUÁRIO / YOUTUBE)
   ========================================================================== */
export function setFieldError(inputId, errorElId, message) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorElId);
  if (input) input.classList.add('input-error');
  if (errEl) errEl.textContent = message;
}

export function clearFieldError(inputId, errorElId) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorElId);
  if (input) input.classList.remove('input-error');
  if (errEl) errEl.textContent = '';
}

export function clearFormErrors(pairs) {
  pairs.forEach(([inputId, errId]) => clearFieldError(inputId, errId));
}

export function bindLiveErrorClearing(pairs) {
  pairs.forEach(([inputId, errId]) => {
    document.getElementById(inputId)?.addEventListener('input', () => clearFieldError(inputId, errId));
  });
}

export function formatCpfMask(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function isValidCPF(rawCpf) {
  const cpf = rawCpf.replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(cpf.charAt(i), 10) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(cpf.charAt(9), 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cpf.charAt(i), 10) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  return rev === parseInt(cpf.charAt(10), 10);
}

export function sanitizeUsername(raw) {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
}

export function isValidYoutubeUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url.trim());
    const validProtocol = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    const validHost = /^(www\.)?(youtube\.com|youtu\.be)$/i.test(parsed.hostname);
    return validProtocol && validHost;
  } catch {
    return false;
  }
}

/* ==========================================================================
   BLOCO: HISTÓRICO DE AUDITORIA PERSISTENTE (AÇÃO, DESCRIÇÃO, DATA, HORA E ADMIN)
   ========================================================================== */
import { supabase } from '../config.js';

let currentAdminName = 'Administrador';
let auditLogsCache = [];

export function setCurrentAdminName(name) {
  if (name && name.trim()) currentAdminName = name.trim();
}

export async function initAuditLogUI() {
  const toggleBtn = document.getElementById('audit-log-toggle');
  const popover = document.getElementById('audit-log-popover');
  const clearBtn = document.getElementById('audit-log-clear');

  toggleBtn?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!popover) return;
    const isOpening = popover.style.display === 'none';
    popover.style.display = isOpening ? 'block' : 'none';
    if (isOpening) await loadAuditLogsFromDB();
  });

  clearBtn?.addEventListener('click', async () => {
    await supabase.from('admin_audit_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    auditLogsCache = [];
    renderAuditLogs();
  });

  document.addEventListener('click', (e) => {
    if (popover && popover.style.display === 'block' && !popover.contains(e.target) && e.target !== toggleBtn) {
      popover.style.display = 'none';
    }
  });

  await loadAuditLogsFromDB();
}

export async function loadAuditLogsFromDB() {
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40);

  if (!error && data) {
    auditLogsCache = data;
    renderAuditLogs();
  }
}

export async function recordAuditLog({ actionType, where, what, before, after }) {
  const resolvedAction = actionType || (
    after === 'Removido' ? 'Exclusão' : (before === 'Não existia' || before === 'Não cadastrado' || before === 'Não constava' ? 'Adição' : 'Alteração')
  );

  const entry = {
    action_type: resolvedAction,
    where_label: where,
    description: what,
    before_val: before || null,
    after_val: after || null,
    admin_name: currentAdminName,
    created_at: new Date().toISOString()
  };

  auditLogsCache.unshift(entry);
  if (auditLogsCache.length > 40) auditLogsCache.pop();
  renderAuditLogs();

  await supabase.from('admin_audit_logs').insert([entry]);
}

function renderAuditLogs() {
  const countEl = document.getElementById('audit-log-count');
  const listEl = document.getElementById('audit-log-list');
  if (countEl) countEl.textContent = String(auditLogsCache.length);
  if (!listEl) return;

  if (!auditLogsCache.length) {
    listEl.innerHTML = '<div class="empty-state" style="padding: 18px 10px;">Nenhuma atividade administrativa registrada.</div>';
    return;
  }

  listEl.innerHTML = auditLogsCache.map(entry => {
    const dt = entry.created_at ? new Date(entry.created_at) : new Date();
    const dateStr = dt.toLocaleDateString('pt-BR');
    const timeStr = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const badgeClass = entry.action_type === 'Exclusão'
      ? 'badge-red'
      : (entry.action_type === 'Adição' ? 'badge-dark' : 'badge');

    return `
      <div class="audit-entry">
        <div class="audit-entry-top">
          <span class="badge ${badgeClass}">${escapeHtml(entry.action_type || 'Alteração')}</span>
          <span class="audit-entry-time">${dateStr} às ${timeStr}</span>
        </div>
        <div class="audit-entry-where" style="margin-top:4px;">${escapeHtml(entry.where_label || '')}</div>
        <div class="audit-entry-what">${escapeHtml(entry.description || '')}</div>
        ${(entry.before_val || entry.after_val) ? `
          <div class="audit-diff-row">
            <span class="audit-before">${escapeHtml(entry.before_val || 'Vazio')}</span>
            <span>→</span>
            <span class="audit-after">${escapeHtml(entry.after_val || 'Removido')}</span>
          </div>
        ` : ''}
        <div style="margin-top:6px; font-size:0.71rem; color:var(--text-secondary); font-weight:700;">
          Admin: ${escapeHtml(entry.admin_name || currentAdminName)}
        </div>
      </div>
    `;
  }).join('');
}