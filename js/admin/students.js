/* ==========================================================================
   BLOCO: IMPORTAÇÕES E REFERÊNCIAS DOM DA ABA DE ALUNOS
   ========================================================================== */
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { normalizeUsernameToEmail, normalizeCpfPassword } from '../auth.js';
import {
  escapeHtml, showToast, showConfirmDialog, recordAuditLog,
  setFieldError, clearFormErrors, formatCpfMask, isValidCPF, sanitizeUsername
} from './ui.js';

export function createStudentsManager(state, callbacks) {
  const createStudentModal = document.getElementById('create-student-modal');
  const openCreateStudentBtn = document.getElementById('open-create-student-modal-btn');
  const closeCreateStudentBtn = document.getElementById('close-create-student-modal-btn');
  const cancelCreateStudentBtn = document.getElementById('cancel-create-student-btn');

  const studentForm = document.getElementById('student-form');
  const studentCpfInput = document.getElementById('student-cpf');
  const studentUsernameInput = document.getElementById('student-username');
  const studentsSearchInput = document.getElementById('students-search');
  const studentsList = document.getElementById('students-list');
  const editStudentModal = document.getElementById('edit-student-modal');
  const editStudentForm = document.getElementById('edit-student-form');

  let searchTerm = '';
  let usernameManuallyEdited = false;

  const openCreateModal = () => {
    if (!createStudentModal) return;
    studentForm?.reset();
    usernameManuallyEdited = false;
    clearFormErrors([
      ['student-name', 'err-student-name'],
      ['student-username', 'err-student-username'],
      ['student-cpf', 'err-student-cpf']
    ]);
    createStudentModal.style.display = 'flex';
    document.getElementById('student-name')?.focus();
  };

  const closeCreateModal = () => {
    if (createStudentModal) createStudentModal.style.display = 'none';
  };

  openCreateStudentBtn?.addEventListener('click', openCreateModal);
  closeCreateStudentBtn?.addEventListener('click', closeCreateModal);
  cancelCreateStudentBtn?.addEventListener('click', closeCreateModal);

  window.closeStudentModal = () => {
    if (editStudentModal) editStudentModal.style.display = 'none';
  };

  /* ==========================================================================
     BLOCO: RENDERIZAÇÃO DA TABELA (SEM COLUNA ÚLTIMO TREINO)
     ========================================================================== */
  function renderStudentsTable() {
    if (!studentsList) return;
    const term = searchTerm.trim().toLowerCase();
    const filtered = state.allStudents.filter(st =>
      !term ||
      (st.full_name || '').toLowerCase().includes(term) ||
      (st.username || '').toLowerCase().includes(term) ||
      (st.plan_type || '').toLowerCase().includes(term)
    );

    if (!filtered.length) {
      studentsList.innerHTML = '<tr><td colspan="4" class="empty-state">Nenhum aluno encontrado.</td></tr>';
      return;
    }

    studentsList.innerHTML = filtered.map(st => `
      <tr>
        <td><strong>${escapeHtml(st.full_name)}</strong></td>
        <td><span class="badge">${escapeHtml(st.username || '—')}</span></td>
        <td><span class="badge badge-red">${escapeHtml(st.plan_type || 'Mensal')}</span></td>
        <td class="actions-cell">
          <button type="button" class="btn-sm btn-dark" data-workout-id="${st.id}">Ficha</button>
          <button type="button" class="btn-sm btn-outline" data-edit-id="${st.id}">Editar</button>
          <button type="button" class="btn-sm btn-danger" data-delete-id="${st.id}">Excluir</button>
        </td>
      </tr>
    `).join('');
  }

  async function loadStudents() {
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, role, plan_type')
      .eq('role', 'student')
      .order('full_name', { ascending: true });

    if (error) {
      showToast('Erro ao carregar alunos', error.message, 'delete');
      return;
    }

    state.allStudents = profiles || [];
    renderStudentsTable();
    await callbacks.onStudentsChanged();
  }

  /* ==========================================================================
     BLOCO: AÇÕES DA TABELA (ABRIR FICHA, MODAL EDITAR E EXCLUIR ALUNO)
     ========================================================================== */
  studentsList?.addEventListener('click', async (e) => {
    const workoutBtn = e.target.closest('[data-workout-id]');
    if (workoutBtn) {
      await callbacks.onOpenWorkout(workoutBtn.dataset.workoutId);
      return;
    }

    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      const st = state.allStudents.find(s => s.id === editBtn.dataset.editId);
      if (!st || !editStudentModal) return;

      clearFormErrors([
        ['edit-student-name', 'err-edit-student-name'],
        ['edit-student-username', 'err-edit-student-username']
      ]);
      document.getElementById('edit-student-id').value = st.id;
      document.getElementById('edit-student-name').value = st.full_name || '';
      document.getElementById('edit-student-username').value = st.username || '';
      document.getElementById('edit-student-plan').value = st.plan_type || 'Mensal';
      editStudentModal.style.display = 'flex';
      return;
    }

    const delBtn = e.target.closest('[data-delete-id]');
    if (delBtn) {
      const st = state.allStudents.find(s => s.id === delBtn.dataset.deleteId);
      if (!st) return;

      const confirmed = await showConfirmDialog(
        'Excluir Aluno?',
        `Deseja excluir "${st.full_name}"? Toda a ficha e o acesso serão removidos.`
      );
      if (!confirmed) return;

      const { error } = await supabase.rpc('admin_delete_student', { target_user_id: st.id });
      if (error) {
        showToast('Erro ao Excluir', error.message, 'delete');
        return;
      }

      await recordAuditLog({
        actionType: 'Remoção',
        where: 'Gestão de Alunos',
        what: `Aluno excluído: ${st.full_name}`,
        before: `${st.full_name} (@${st.username || '—'} • ${st.plan_type || 'Mensal'})`
      });

      callbacks.onStudentDeleted(st.id);
      showToast('Aluno Excluído', `${st.full_name} foi removido do sistema.`, 'delete');
      await loadStudents();
    }
  });

  /* ==========================================================================
     BLOCO: FORMULÁRIOS DE CADASTRO (AUTO-USUÁRIO) E EDIÇÃO DE ALUNO
     ========================================================================== */
  document.getElementById('student-name')?.addEventListener('input', (e) => {
    if (usernameManuallyEdited || !studentUsernameInput) return;
    const parts = e.target.value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (parts.length === 1) {
      studentUsernameInput.value = sanitizeUsername(parts[0]);
    } else if (parts.length >= 2) {
      studentUsernameInput.value = sanitizeUsername(`${parts[0]}.${parts[parts.length - 1]}`);
    } else {
      studentUsernameInput.value = '';
    }
  });

  studentUsernameInput?.addEventListener('input', (e) => {
    usernameManuallyEdited = e.target.value.trim().length > 0;
    e.target.value = sanitizeUsername(e.target.value);
  });

  studentCpfInput?.addEventListener('input', (e) => {
    e.target.value = formatCpfMask(e.target.value);
  });

  document.getElementById('edit-student-username')?.addEventListener('input', (e) => {
    e.target.value = sanitizeUsername(e.target.value);
  });

  studentsSearchInput?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderStudentsTable();
  });

  studentForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors([
      ['student-name', 'err-student-name'],
      ['student-username', 'err-student-username'],
      ['student-cpf', 'err-student-cpf']
    ]);

    const fullName = document.getElementById('student-name').value.trim();
    const rawUsername = sanitizeUsername(document.getElementById('student-username').value);
    const rawCpf = document.getElementById('student-cpf').value;
    const planType = document.getElementById('student-plan')?.value || 'Mensal';

    let hasError = false;
    if (fullName.length < 3 || !fullName.includes(' ')) {
      setFieldError('student-name', 'err-student-name', 'Informe o nome e sobrenome completos.');
      hasError = true;
    }
    if (rawUsername.length < 3) {
      setFieldError('student-username', 'err-student-username', 'Mínimo 3 caracteres.');
      hasError = true;
    } else if (state.allStudents.some(s => s.username === rawUsername)) {
      setFieldError('student-username', 'err-student-username', `O usuário "${rawUsername}" já existe.`);
      hasError = true;
    }
    if (!isValidCPF(rawCpf)) {
      setFieldError('student-cpf', 'err-student-cpf', 'CPF inválido.');
      hasError = true;
    }
    if (hasError) return;

    const submitBtn = studentForm.querySelector('button[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Cadastrando...'; }

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    const tempSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: signUpData, error: signUpError } = await tempSupabase.auth.signUp({
      email: normalizeUsernameToEmail(rawUsername),
      password: normalizeCpfPassword(rawCpf),
      options: { data: { full_name: fullName, username: rawUsername, role: 'student' } }
    });

    if (signUpError) {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Cadastrar Aluno'; }
      setFieldError('student-username', 'err-student-username', 'Usuário já possui conta ativa.');
      showToast('Erro no Cadastro', signUpError.message, 'delete');
      return;
    }

    if (signUpData?.user?.id) {
      await supabase.from('profiles').upsert([{
        id: signUpData.user.id,
        full_name: fullName,
        username: rawUsername,
        role: 'student',
        plan_type: planType
      }]);
    }

    await recordAuditLog({
      actionType: 'Adição',
      where: 'Gestão de Alunos',
      what: 'Novo aluno matriculado',
      after: `${fullName} (@${rawUsername} • ${planType})`
    });

    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Cadastrar Aluno'; }
    studentForm.reset();
    usernameManuallyEdited = false;
    closeCreateModal();
    showToast('Aluno Cadastrado!', `${fullName} (${planType}) adicionado com sucesso.`, 'create');
    await loadStudents();
  });

  editStudentForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors([
      ['edit-student-name', 'err-edit-student-name'],
      ['edit-student-username', 'err-edit-student-username']
    ]);

    const id = document.getElementById('edit-student-id').value;
    const prevStudent = state.allStudents.find(s => s.id === id);
    const fullName = document.getElementById('edit-student-name').value.trim();
    const username = sanitizeUsername(document.getElementById('edit-student-username').value);
    const planType = document.getElementById('edit-student-plan')?.value || 'Mensal';

    let hasError = false;
    if (fullName.length < 3 || !fullName.includes(' ')) {
      setFieldError('edit-student-name', 'err-edit-student-name', 'Informe o nome e sobrenome completos.');
      hasError = true;
    }
    if (username.length < 3) {
      setFieldError('edit-student-username', 'err-edit-student-username', 'Mínimo 3 caracteres.');
      hasError = true;
    } else if (state.allStudents.some(s => s.username === username && s.id !== id)) {
      setFieldError('edit-student-username', 'err-edit-student-username', `Usuário "${username}" em uso.`);
      hasError = true;
    }
    if (hasError) return;

    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, username, plan_type: planType })
      .eq('id', id);

    if (error) {
      showToast('Erro ao Atualizar', error.message, 'delete');
      return;
    }

    if (prevStudent) {
      await recordAuditLog({
        actionType: 'Alteração',
        where: 'Gestão de Alunos',
        what: 'Dados do aluno editados',
        before: `${prevStudent.full_name} (@${prevStudent.username || '—'} • ${prevStudent.plan_type || 'Mensal'})`,
        after: `${fullName} (@${username} • ${planType})`
      });
    }

    window.closeStudentModal();
    showToast('Aluno Atualizado!', 'Dados salvos com sucesso.', 'update');
    await loadStudents();
  });

  return { loadStudents };
} 