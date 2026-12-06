/* ==========================================================================
   BLOCO: IMPORTAÇÕES E REFERÊNCIAS DOM DA ABA DE APARELHOS
   ========================================================================== */
import { supabase } from '../config.js';
import {
  escapeHtml, showToast, showConfirmDialog, recordAuditLog,
  setFieldError, clearFormErrors, isValidOptionalUrl
} from './ui.js';

export function createExercisesManager(state, callbacks) {
  const createExerciseModal = document.getElementById('create-exercise-modal');
  const openCreateExerciseBtn = document.getElementById('open-create-exercise-modal-btn');
  const closeCreateExerciseBtn = document.getElementById('close-create-exercise-modal-btn');
  const cancelCreateExerciseBtn = document.getElementById('cancel-create-exercise-btn');

  const exerciseForm = document.getElementById('exercise-form');
  const exerciseHasAccessory = document.getElementById('exercise-has-accessory');
  const exerciseAccessoryWrapper = document.getElementById('exercise-accessory-wrapper');
  const exerciseAccessoryText = document.getElementById('exercise-accessory-text');
  const exercisesSearchInput = document.getElementById('exercises-search');
  const groupedContainer = document.getElementById('exercises-grouped-container');

  const editExerciseModal = document.getElementById('edit-exercise-modal');
  const editExerciseForm = document.getElementById('edit-exercise-form');
  const editExerciseHasAccessory = document.getElementById('edit-exercise-has-accessory');
  const editExerciseAccessoryWrapper = document.getElementById('edit-exercise-accessory-wrapper');
  const editExerciseAccessoryText = document.getElementById('edit-exercise-accessory-text');

  let searchTerm = '';

  const openCreateModal = (prefillName = '') => {
    if (!createExerciseModal) return;
    exerciseForm?.reset();
    if (exerciseAccessoryWrapper) exerciseAccessoryWrapper.style.display = 'none';
    clearFormErrors([
      ['exercise-machine', 'err-exercise-machine'],
      ['exercise-name', 'err-exercise-name'],
      ['exercise-video', 'err-exercise-video'],
      ['exercise-accessory-text', 'err-exercise-accessory']
    ]);
    if (prefillName) {
      const nameInput = document.getElementById('exercise-name');
      if (nameInput) nameInput.value = prefillName;
    }
    createExerciseModal.style.display = 'flex';
    document.getElementById('exercise-machine')?.focus();
  };

  const closeCreateModal = () => {
    if (createExerciseModal) createExerciseModal.style.display = 'none';
  };

  openCreateExerciseBtn?.addEventListener('click', () => openCreateModal());
  closeCreateExerciseBtn?.addEventListener('click', closeCreateModal);
  cancelCreateExerciseBtn?.addEventListener('click', closeCreateModal);

  window.closeExerciseModal = () => {
    if (editExerciseModal) editExerciseModal.style.display = 'none';
  };

  /* ==========================================================================
     BLOCO: RENDERIZAÇÃO AGRUPADA POR GRUPAMENTO MUSCULAR
     ========================================================================== */
  function renderGroupedExercises() {
    if (!groupedContainer) return;
    const term = searchTerm.trim().toLowerCase();

    const filtered = state.allExercises.filter(ex =>
      !term ||
      (ex.name || '').toLowerCase().includes(term) ||
      String(ex.machine_number || '').toLowerCase().includes(term) ||
      (ex.muscle_group || '').toLowerCase().includes(term)
    );

    if (!filtered.length) {
      groupedContainer.innerHTML = '<div class="empty-state">Nenhum aparelho encontrado.</div>';
      return;
    }

    const groups = {};
    filtered.forEach(ex => {
      const group = ex.muscle_group || 'Outros';
      if (!groups[group]) groups[group] = [];
      groups[group].push(ex);
    });

    const orderedGroups = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    groupedContainer.innerHTML = orderedGroups.map(groupName => {
      const items = groups[groupName].sort((a, b) =>
        String(a.machine_number).localeCompare(String(b.machine_number), 'pt-BR', { numeric: true })
      );

      return `
        <section class="muscle-group-card">
          <header class="muscle-group-header">
            <div class="muscle-group-title-wrap">
              <span class="muscle-group-accent" aria-hidden="true"></span>
              <div>
                <h4 class="muscle-group-title">${escapeHtml(groupName)}</h4>
                <span class="muscle-group-sub">Grupamento muscular cadastrado</span>
              </div>
            </div>
            <span class="badge badge-dark">${items.length} ${items.length === 1 ? 'aparelho' : 'aparelhos'}</span>
          </header>

          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:110px;">Máquina</th>
                  <th>Exercício</th>
                  <th>Acessório / Obs.</th>
                  <th style="width:180px;">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(ex => `
                  <tr>
                    <td><span class="badge badge-red">#${escapeHtml(ex.machine_number)}</span></td>
                    <td>
                      <strong>${escapeHtml(ex.name)}</strong>
                      ${ex.video_url ? `<div style="margin-top:3px;"><a href="${escapeHtml(ex.video_url)}" target="_blank" rel="noopener" style="font-size:0.76rem; color:var(--red-techgym); font-weight:700;">Ver demonstração ↗</a></div>` : ''}
                    </td>
                    <td>${ex.equipment_notes ? `<span class="badge">${escapeHtml(ex.equipment_notes)}</span>` : '<span class="text-muted-sm">Padrão</span>'}</td>
                    <td class="actions-cell">
                      <button type="button" class="btn-sm btn-outline" data-edit-ex="${ex.id}">Editar</button>
                      <button type="button" class="btn-sm btn-danger" data-delete-ex="${ex.id}">Excluir</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      `;
    }).join('');
  }

  async function loadExercises() {
    const { data, error } = await supabase
      .from('exercises')
      .select('*')
      .order('machine_number', { ascending: true });

    if (error) {
      showToast('Erro ao Carregar Catálogo', error.message, 'delete');
      return;
    }

    state.allExercises = data || [];
    renderGroupedExercises();
    callbacks.onExercisesChanged?.();
  }

  /* ==========================================================================
     BLOCO: AÇÕES DA TABELA (MODAL EDITAR E EXCLUIR APARELHO)
     ========================================================================== */
  groupedContainer?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-ex]');
    if (editBtn) {
      const ex = state.allExercises.find(item => String(item.id) === String(editBtn.dataset.editEx));
      if (!ex || !editExerciseModal) return;

      clearFormErrors([
        ['edit-exercise-machine', 'err-edit-exercise-machine'],
        ['edit-exercise-name', 'err-edit-exercise-name'],
        ['edit-exercise-video', 'err-edit-exercise-video'],
        ['edit-exercise-accessory-text', 'err-edit-exercise-accessory']
      ]);

      document.getElementById('edit-exercise-id').value = ex.id;
      document.getElementById('edit-exercise-machine').value = ex.machine_number || '';
      document.getElementById('edit-exercise-muscle').value = ex.muscle_group || 'Peito';
      document.getElementById('edit-exercise-name').value = ex.name || '';
      document.getElementById('edit-exercise-video').value = ex.video_url || '';

      const hasAcc = Boolean(ex.equipment_notes);
      if (editExerciseHasAccessory) editExerciseHasAccessory.checked = hasAcc;
      if (editExerciseAccessoryWrapper) editExerciseAccessoryWrapper.style.display = hasAcc ? 'block' : 'none';
      if (editExerciseAccessoryText) editExerciseAccessoryText.value = ex.equipment_notes || '';

      editExerciseModal.style.display = 'flex';
      return;
    }

    const delBtn = e.target.closest('[data-delete-ex]');
    if (delBtn) {
      const ex = state.allExercises.find(item => String(item.id) === String(delBtn.dataset.deleteEx));
      if (!ex) return;

      const confirmed = await showConfirmDialog(
        'Excluir Aparelho?',
        `Deseja remover "${ex.name}" (Máq. #${ex.machine_number}) do catálogo?`
      );
      if (!confirmed) return;

      const { error } = await supabase.from('exercises').delete().eq('id', ex.id);
      if (error) {
        showToast('Erro ao Excluir', error.message, 'delete');
        return;
      }

      await recordAuditLog({
        actionType: 'Remoção',
        where: 'Catálogo de Aparelhos',
        what: `Aparelho excluído: ${ex.name}`,
        before: `#${ex.machine_number} — ${ex.name} (${ex.muscle_group})`
      });

      showToast('Aparelho Excluído', `${ex.name} removido do catálogo.`, 'delete');
      await loadExercises();
    }
  });

  /* ==========================================================================
     BLOCO: FORMULÁRIOS DE CADASTRO (MODAL) E EDIÇÃO DE APARELHO
     ========================================================================== */
  exerciseHasAccessory?.addEventListener('change', (e) => {
    if (!exerciseAccessoryWrapper) return;
    exerciseAccessoryWrapper.style.display = e.target.checked ? 'block' : 'none';
    if (!e.target.checked && exerciseAccessoryText) exerciseAccessoryText.value = '';
  });

  editExerciseHasAccessory?.addEventListener('change', (e) => {
    if (!editExerciseAccessoryWrapper) return;
    editExerciseAccessoryWrapper.style.display = e.target.checked ? 'block' : 'none';
    if (!e.target.checked && editExerciseAccessoryText) editExerciseAccessoryText.value = '';
  });

  exercisesSearchInput?.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderGroupedExercises();
  });

  exerciseForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors([
      ['exercise-machine', 'err-exercise-machine'],
      ['exercise-name', 'err-exercise-name'],
      ['exercise-video', 'err-exercise-video'],
      ['exercise-accessory-text', 'err-exercise-accessory']
    ]);

    const machine = document.getElementById('exercise-machine').value.trim();
    const muscle = document.getElementById('exercise-muscle').value;
    const name = document.getElementById('exercise-name').value.trim();
    const videoUrl = document.getElementById('exercise-video').value.trim();
    const needsAccessory = Boolean(exerciseHasAccessory?.checked);
    const accessoryNote = needsAccessory ? (exerciseAccessoryText?.value.trim() || '') : '';

    let hasError = false;
    if (!machine) {
      setFieldError('exercise-machine', 'err-exercise-machine', 'Informe o número da máquina ou "Livre".');
      hasError = true;
    }
    if (name.length < 2) {
      setFieldError('exercise-name', 'err-exercise-name', 'Informe o nome do exercício.');
      hasError = true;
    }
    if (!isValidOptionalUrl(videoUrl)) {
      setFieldError('exercise-video', 'err-exercise-video', 'URL inválida (use http:// ou https://).');
      hasError = true;
    }
    if (needsAccessory && !accessoryNote) {
      setFieldError('exercise-accessory-text', 'err-exercise-accessory', 'Descreva o acessório obrigatório.');
      hasError = true;
    }
    if (hasError) return;

    const submitBtn = exerciseForm.querySelector('button[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Salvando...'; }

    const { error } = await supabase.from('exercises').insert([{
      machine_number: machine,
      muscle_group: muscle,
      name,
      video_url: videoUrl || null,
      equipment_notes: accessoryNote || null
    }]);

    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Salvar Aparelho'; }

    if (error) {
      showToast('Erro ao Cadastrar', error.message, 'delete');
      return;
    }

    await recordAuditLog({
      actionType: 'Adição',
      where: 'Catálogo de Aparelhos',
      what: 'Novo aparelho cadastrado',
      after: `#${machine} — ${name} (${muscle})`
    });

    exerciseForm.reset();
    if (exerciseAccessoryWrapper) exerciseAccessoryWrapper.style.display = 'none';
    closeCreateModal();
    showToast('Aparelho Cadastrado!', `${name} adicionado em ${muscle}.`, 'create');
    await loadExercises();
  });

  editExerciseForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors([
      ['edit-exercise-machine', 'err-edit-exercise-machine'],
      ['edit-exercise-name', 'err-edit-exercise-name'],
      ['edit-exercise-video', 'err-edit-exercise-video'],
      ['edit-exercise-accessory-text', 'err-edit-exercise-accessory']
    ]);

    const id = document.getElementById('edit-exercise-id').value;
    const prevEx = state.allExercises.find(item => String(item.id) === String(id));
    const machine = document.getElementById('edit-exercise-machine').value.trim();
    const muscle = document.getElementById('edit-exercise-muscle').value;
    const name = document.getElementById('edit-exercise-name').value.trim();
    const videoUrl = document.getElementById('edit-exercise-video').value.trim();
    const needsAccessory = Boolean(editExerciseHasAccessory?.checked);
    const accessoryNote = needsAccessory ? (editExerciseAccessoryText?.value.trim() || '') : '';

    let hasError = false;
    if (!machine) {
      setFieldError('edit-exercise-machine', 'err-edit-exercise-machine', 'Informe o número da máquina.');
      hasError = true;
    }
    if (name.length < 2) {
      setFieldError('edit-exercise-name', 'err-edit-exercise-name', 'Informe o nome do exercício.');
      hasError = true;
    }
    if (!isValidOptionalUrl(videoUrl)) {
      setFieldError('edit-exercise-video', 'err-edit-exercise-video', 'URL inválida.');
      hasError = true;
    }
    if (needsAccessory && !accessoryNote) {
      setFieldError('edit-exercise-accessory-text', 'err-edit-exercise-accessory', 'Descreva o acessório.');
      hasError = true;
    }
    if (hasError) return;

    const { error } = await supabase
      .from('exercises')
      .update({
        machine_number: machine,
        muscle_group: muscle,
        name,
        video_url: videoUrl || null,
        equipment_notes: accessoryNote || null
      })
      .eq('id', id);

    if (error) {
      showToast('Erro ao Atualizar', error.message, 'delete');
      return;
    }

    if (prevEx) {
      await recordAuditLog({
        actionType: 'Alteração',
        where: 'Catálogo de Aparelhos',
        what: 'Aparelho editado',
        before: `#${prevEx.machine_number} — ${prevEx.name} (${prevEx.muscle_group})`,
        after: `#${machine} — ${name} (${muscle})`
      });
    }

    window.closeExerciseModal();
    showToast('Aparelho Atualizado!', `${name} atualizado com sucesso.`, 'update');
    await loadExercises();
  });

  return {
    loadExercises,
    openCreateModal
  };
}