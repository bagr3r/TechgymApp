/* ==========================================================================
   BLOCO: IMPORTAÇÕES E CONFIGURAÇÃO DE DIVISÕES
   ========================================================================== */
import { supabase } from '../config.js';
import { escapeHtml, showToast, showConfirmDialog, recordAuditLog } from './ui.js';

const SPLIT_DAYS = {
  'Full body': ['A'],
  'AB': ['A', 'B'],
  'ABC': ['A', 'B', 'C'],
  'ABCD': ['A', 'B', 'C', 'D'],
  'ABCDE': ['A', 'B', 'C', 'D', 'E']
};

function inferSplitFromDivisions(divisions) {
  const unique = [...new Set(divisions)].sort();
  if (unique.includes('E')) return 'ABCDE';
  if (unique.includes('D')) return 'ABCD';
  if (unique.includes('C')) return 'ABC';
  if (unique.includes('B')) return 'AB';
  return 'Full body';
}

export function createWorkoutBuilder(state, callbacks) {
  /* ==========================================================================
     BLOCO: REFERÊNCIAS DOM E ESTADO DA LISTA / VISUALIZADOR / MODAL
     ========================================================================== */
  const searchInput = document.getElementById('fichas-student-search');
  const statusFilter = document.getElementById('filter-plan-status');
  const splitFilter = document.getElementById('filter-plan-split');
  const studentsListEl = document.getElementById('fichas-students-list');
  const previewPanelEl = document.getElementById('workout-preview-panel');

  const mobilePreviewModal = document.getElementById('mobile-student-preview-modal');
  const mobilePreviewTitleEl = document.getElementById('mobile-preview-modal-title');
  const mobilePreviewBodyEl = document.getElementById('mobile-preview-modal-body');
  const closeMobilePreviewModalBtn = document.getElementById('close-mobile-preview-modal-btn');

  const builderModal = document.getElementById('workout-builder-modal');
  const modalTitleEl = document.getElementById('modal-workout-title');
  const modalPlanBadgeEl = document.getElementById('modal-workout-student-plan');
  const closeBuilderModalBtn = document.getElementById('close-workout-modal-btn');

  const planSplitSelect = document.getElementById('plan-split-type');
  const saveTemplateBtn = document.getElementById('save-as-template-btn');
  const saveWorkoutBatchBtn = document.getElementById('save-workout-batch-btn');
  const cancelWorkoutBatchBtn = document.getElementById('cancel-workout-batch-btn');
  const catalogSearchInput = document.getElementById('catalog-search');
  const catalogItemsList = document.getElementById('catalog-items-list');
  const templatesSearchInput = document.getElementById('templates-search');
  const templatesListEl = document.getElementById('templates-list');
  const dayTabsContainer = document.getElementById('day-tabs-container');
  const divisionLabelBar = document.getElementById('division-label-bar');
  const divisionLabelTitle = document.getElementById('day-division-label-title');
  const divisionLabelInput = document.getElementById('day-division-label');
  const dayExercisesEditor = document.getElementById('day-exercises-editor');

  let allPlansByStudent = {};
  let selectedStudentId = null;
  let editingStudentId = null;

  let currentStudentPlans = [];
  let originalStudentPlans = [];
  let deletedPlanIds = [];
  let allTemplates = [];
  let activeSplitType = 'ABC';
  let activeDay = 'A';
  let catalogSearchTerm = '';
  let templatesSearchTerm = '';

  const isMobileViewport = () => window.innerWidth <= 768;

  function closeMobilePreviewModal() {
    if (mobilePreviewModal) mobilePreviewModal.style.display = 'none';
  }

  closeMobilePreviewModalBtn?.addEventListener('click', closeMobilePreviewModal);
  mobilePreviewModal?.addEventListener('click', (e) => {
    if (e.target === mobilePreviewModal) closeMobilePreviewModal();
  });

  /* ==========================================================================
     BLOCO: INDEXAÇÃO DE FICHAS POR ALUNO E RENDERIZAÇÃO DA LISTA PRIORIZADA
     ========================================================================== */
  async function reloadAllPlansIndex() {
    const { data, error } = await supabase
      .from('workout_plans')
      .select(`
        id, student_id, exercise_id, division, division_label, sets, reps, rest_seconds, notes, created_at,
        exercises ( name, machine_number, muscle_group, equipment_notes )
      `);

    if (error) return;

    const map = {};
    (data || []).forEach(row => {
      if (!map[row.student_id]) {
        map[row.student_id] = {
          items: [],
          earliestCreatedAt: row.created_at || null,
          divisions: []
        };
      }
      map[row.student_id].items.push(row);
      map[row.student_id].divisions.push(row.division);
      if (row.created_at && (!map[row.student_id].earliestCreatedAt || row.created_at < map[row.student_id].earliestCreatedAt)) {
        map[row.student_id].earliestCreatedAt = row.created_at;
      }
    });

    Object.values(map).forEach(entry => {
      entry.splitType = inferSplitFromDivisions(entry.divisions);
    });

    allPlansByStudent = map;
    renderStudentsDirectory();
    if (selectedStudentId) renderStudentPreview(selectedStudentId, false);
  }

  function renderStudentsDirectory() {
    if (!studentsListEl) return;

    const nameTerm = (searchInput?.value || '').trim().toLowerCase();
    const statusVal = statusFilter?.value || 'all';
    const splitVal = splitFilter?.value || 'all';

    const enriched = state.allStudents.map(st => {
      const planInfo = allPlansByStudent[st.id];
      const hasPlan = Boolean(planInfo && planInfo.items.length > 0);
      const createdAt = planInfo?.earliestCreatedAt ? new Date(planInfo.earliestCreatedAt) : null;
      return {
        ...st,
        hasPlan,
        planInfo,
        createdAt
      };
    });

    const filtered = enriched.filter(st => {
      if (nameTerm && !(st.full_name || '').toLowerCase().includes(nameTerm)) return false;
      if (statusVal === 'pending' && st.hasPlan) return false;
      if (statusVal === 'has_plan' && !st.hasPlan) return false;
      if (splitVal !== 'all' && (!st.hasPlan || st.planInfo.splitType !== splitVal)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (a.hasPlan !== b.hasPlan) return a.hasPlan ? 1 : -1;
      return (a.full_name || '').localeCompare(b.full_name || '', 'pt-BR');
    });

    if (!filtered.length) {
      studentsListEl.innerHTML = '<div class="empty-state">Nenhum aluno encontrado com os filtros selecionados.</div>';
      return;
    }

    studentsListEl.innerHTML = filtered.map(st => {
      const isSelected = String(st.id) === String(selectedStudentId);
      let statusHtml = '';

      if (st.hasPlan) {
        const refDate = st.createdAt && !Number.isNaN(st.createdAt.getTime()) ? st.createdAt : new Date();
        const diffDays = Math.max(0, Math.floor((Date.now() - refDate.getTime()) / (1000 * 60 * 60 * 24)));
        const exactDate = refDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const exactTime = refDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const ageText = diffDays === 0 ? 'Criada hoje' : `Há ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;

        statusHtml = `
          <span class="status-pill-active">Tem ficha</span>
          <span class="plan-days-age" title="Criada em ${exactDate} às ${exactTime}">${ageText}</span>
          <span class="badge">${escapeHtml(st.planInfo.splitType)}</span>
        `;
      } else {
        statusHtml = `<span class="status-pill-pending">Aguardando ficha</span>`;
      }

      return `
        <div class="student-plan-card ${isSelected ? 'selected' : ''}" data-select-student="${st.id}">
          <div class="student-plan-card-info">
            <strong>${escapeHtml(st.full_name)}</strong>
            <div class="student-plan-meta">
              ${statusHtml}
            </div>
          </div>
          <span class="card-select-chevron" aria-hidden="true">›</span>
        </div>
      `;
    }).join('');
  }

  /* ==========================================================================
     BLOCO: VISUALIZAÇÃO DA FICHA (PAINEL DESKTOP OU MODAL MOBILE)
     ========================================================================== */
  function buildPreviewMarkup(student, planInfo, idPrefix) {
    const hasPlan = Boolean(planInfo && planInfo.items.length > 0);

    if (!hasPlan) {
      return `
        <div class="viewer-header">
          <div>
            <h3 style="font-size:1.08rem; font-weight:900;">${escapeHtml(student.full_name)}</h3>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-top:6px;">
              <span class="badge">${escapeHtml(student.plan_type || 'Mensal')}</span>
              <span class="status-pill-pending">Aguardando ficha</span>
            </div>
          </div>
          <button type="button" class="btn-primary btn-sm" id="${idPrefix}-mount-top-btn">Montar Ficha</button>
        </div>
        <div class="empty-state" style="padding: 32px 16px;">
          Nenhuma ficha de treino cadastrada para este aluno ainda.<br><br>
          <button type="button" class="btn-primary btn-sm" id="${idPrefix}-mount-btn">
            Montar Ficha Agora
          </button>
        </div>
      `;
    }

    const refDate = planInfo.earliestCreatedAt ? new Date(planInfo.earliestCreatedAt) : null;
    const createdLabel = refDate && !Number.isNaN(refDate.getTime())
      ? ` • Criada em ${refDate.toLocaleDateString('pt-BR')} às ${refDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
      : '';

    const groupedByDay = {};
    planInfo.items.forEach(item => {
      if (!groupedByDay[item.division]) groupedByDay[item.division] = [];
      groupedByDay[item.division].push(item);
    });

    const days = Object.keys(groupedByDay).sort();

    return `
      <div class="viewer-header">
        <div>
          <h3 style="font-size:1.08rem; font-weight:900;">${escapeHtml(student.full_name)}</h3>
          <span style="display:block; margin-top:4px; font-size:0.78rem; color:var(--text-secondary); font-weight:700;">
            Plano ${escapeHtml(student.plan_type || 'Mensal')} • Divisão ${escapeHtml(planInfo.splitType)} • ${planInfo.items.length} exercícios${createdLabel}
          </span>
        </div>
        <button type="button" class="btn-dark btn-sm" id="${idPrefix}-edit-btn">Editar Ficha</button>
      </div>

      ${days.map(day => {
        const list = groupedByDay[day];
        const customLabel = list.find(i => i.division_label)?.division_label;
        const headerTitle = customLabel ? `Treino ${day} — ${customLabel}` : `Treino ${day}`;
        return `
          <div class="viewer-day-block">
            <div class="viewer-day-title">${escapeHtml(headerTitle)}</div>
            ${list.map(it => {
              const ex = Array.isArray(it.exercises) ? it.exercises[0] : it.exercises;
              return `
                <div class="viewer-ex-item">
                  <div>
                    <strong>#${escapeHtml(ex?.machine_number || '—')} ${escapeHtml(ex?.name || 'Exercício')}</strong>
                    ${it.notes ? `<div style="font-size:0.74rem; color:var(--text-secondary); margin-top:2px;">Obs: ${escapeHtml(it.notes)}</div>` : ''}
                  </div>
                  <span class="badge">${it.sets}x${escapeHtml(it.reps)} • ${it.rest_seconds || 60}s</span>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }).join('')}
    `;
  }

  function bindPreviewButtons(studentId, idPrefix) {
    const openAndCloseMobile = () => {
      closeMobilePreviewModal();
      openBuilderModal(studentId);
    };
    document.getElementById(`${idPrefix}-mount-top-btn`)?.addEventListener('click', openAndCloseMobile);
    document.getElementById(`${idPrefix}-mount-btn`)?.addEventListener('click', openAndCloseMobile);
    document.getElementById(`${idPrefix}-edit-btn`)?.addEventListener('click', openAndCloseMobile);
  }

  function renderStudentPreview(studentId, openModalOnMobile = true) {
    const student = state.allStudents.find(s => String(s.id) === String(studentId));
    if (!student) {
      if (previewPanelEl) {
        previewPanelEl.innerHTML = '<div class="empty-state" style="padding: 48px 20px;">Selecione um aluno na lista ao lado para visualizar a ficha de treino.</div>';
      }
      return;
    }

    const planInfo = allPlansByStudent[student.id];

    // Atualiza painel desktop sempre (para manter sincronizado)
    if (previewPanelEl) {
      previewPanelEl.innerHTML = buildPreviewMarkup(student, planInfo, 'desktop-preview');
      bindPreviewButtons(student.id, 'desktop-preview');
    }

    // No celular, exibe os detalhes em um modal dedicado
    if (isMobileViewport() && mobilePreviewModal && mobilePreviewBodyEl) {
      if (mobilePreviewTitleEl) mobilePreviewTitleEl.textContent = student.full_name;
      mobilePreviewBodyEl.innerHTML = buildPreviewMarkup(student, planInfo, 'mobile-preview');
      bindPreviewButtons(student.id, 'mobile-preview');
      if (openModalOnMobile) {
        mobilePreviewModal.style.display = 'flex';
      }
    }
  }

  /* ==========================================================================
     BLOCO: ABERTURA E FECHAMENTO DO MODAL DE MONTAGEM / EDIÇÃO DE FICHA
     ========================================================================== */
  async function openBuilderModal(studentId) {
    const student = state.allStudents.find(s => String(s.id) === String(studentId));
    if (!student || !builderModal) return;

    selectedStudentId = student.id;
    editingStudentId = student.id;
    renderStudentsDirectory();
    renderStudentPreview(student.id, false);

    if (modalTitleEl) modalTitleEl.textContent = `Ficha de Treino — ${student.full_name}`;
    if (modalPlanBadgeEl) modalPlanBadgeEl.textContent = student.plan_type || 'Mensal';

    builderModal.style.display = 'flex';
    await loadStudentPlansIntoModal(student.id);
  }

  async function closeBuilderModal() {
    if (state.hasUnsavedPlanChanges) {
      const discard = await showConfirmDialog(
        'Alterações Não Salvas!',
        'Você modificou a ficha de treino e ainda não clicou em "Salvar Ficha". Deseja descartar as alterações e fechar?'
      );
      if (!discard) return;
      restoreFromOriginalSnapshot();
    }
    editingStudentId = null;
    if (builderModal) builderModal.style.display = 'none';
  }

  closeBuilderModalBtn?.addEventListener('click', closeBuilderModal);

  /* ==========================================================================
     BLOCO: CONTROLE DE ALTERAÇÕES EM MEMÓRIA E SALVAMENTO EM LOTE NO MODAL
     ========================================================================== */
  function setUnsavedState(isDirty) {
    state.hasUnsavedPlanChanges = isDirty;
    if (cancelWorkoutBatchBtn) cancelWorkoutBatchBtn.style.display = isDirty ? 'inline-flex' : 'none';
    if (!saveWorkoutBatchBtn) return;

    saveWorkoutBatchBtn.disabled = !editingStudentId || !isDirty;
    if (isDirty) {
      saveWorkoutBatchBtn.classList.add('has-changes');
      saveWorkoutBatchBtn.textContent = 'Salvar Ficha *';
    } else {
      saveWorkoutBatchBtn.classList.remove('has-changes');
      saveWorkoutBatchBtn.textContent = 'Salvar Ficha';
    }
  }

  function restoreFromOriginalSnapshot() {
    currentStudentPlans = JSON.parse(JSON.stringify(originalStudentPlans));
    deletedPlanIds = [];
    setUnsavedState(false);
    renderDayTabs();
    renderDayEditor();
  }

  function getActiveDivisionLabel() {
    const existing = currentStudentPlans.find(p => p.division === activeDay && p.division_label);
    return existing ? existing.division_label : '';
  }

  function syncDivisionLabelBar() {
    if (!divisionLabelBar || !divisionLabelTitle || !divisionLabelInput) return;
    divisionLabelBar.style.display = 'flex';
    const dayTitle = activeSplitType === 'Full body' ? 'Treino Único' : `Treino ${activeDay}`;
    divisionLabelTitle.textContent = `Grupamento do ${dayTitle}:`;
    divisionLabelInput.value = getActiveDivisionLabel();
  }

  function renderDayTabs() {
    if (!dayTabsContainer) return;
    const days = SPLIT_DAYS[activeSplitType] || ['A', 'B', 'C'];
    if (!days.includes(activeDay)) activeDay = days[0];

    dayTabsContainer.innerHTML = days.map(day => {
      const dayItems = currentStudentPlans.filter(p => p.division === day);
      const customLabel = dayItems.find(p => p.division_label)?.division_label;
      const baseName = activeSplitType === 'Full body' ? 'Treino Único' : `Treino ${day}`;
      const fullTitle = customLabel ? `${baseName} — ${customLabel}` : baseName;

      return `
        <button type="button" class="day-tab ${day === activeDay ? 'active' : ''}" data-day="${day}">
          ${escapeHtml(fullTitle)} (${dayItems.length})
        </button>
      `;
    }).join('');

    dayTabsContainer.querySelectorAll('.day-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeDay = btn.dataset.day;
        renderDayTabs();
        syncDivisionLabelBar();
        renderDayEditor();
      });
    });

    syncDivisionLabelBar();
  }

  function renderDayEditor() {
    if (!dayExercisesEditor) return;
    const dayItems = currentStudentPlans.filter(item => item.division === activeDay);
    if (!dayItems.length) {
      dayExercisesEditor.innerHTML = `
        <div class="empty-state">
          Nenhum exercício no <strong>Treino ${activeDay}</strong> ainda.<br>
          Busque um aparelho ao lado ou importe um <strong>Modelo Pronto</strong>.
        </div>`;
      return;
    }

    dayExercisesEditor.innerHTML = dayItems.map(item => {
      const ex = Array.isArray(item.exercises) ? item.exercises[0] : item.exercises;
      return `
        <div class="plan-edit-row" data-item-id="${item.id}">
          <div class="ex-name-col">
            <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
              <span class="badge badge-dark">Máq. #${escapeHtml(ex?.machine_number || '—')}</span>
              ${item.isNew ? '<span class="badge badge-red">Novo (não salvo)</span>' : ''}
            </div>
            <strong>${escapeHtml(ex?.name || 'Exercício')}</strong>
            ${ex?.equipment_notes ? `<small style="display:block; color:var(--red-techgym); font-weight:600; font-size:0.72rem; margin-top:2px;">Usar: ${escapeHtml(ex.equipment_notes)}</small>` : ''}
          </div>
          <div>
            <span class="inline-field-label">Séries</span>
            <input type="number" min="1" max="20" value="${item.sets}" data-field="sets">
          </div>
          <div>
            <span class="inline-field-label">Reps</span>
            <input type="text" value="${escapeHtml(item.reps)}" data-field="reps">
          </div>
          <div>
            <span class="inline-field-label">Desc (s)</span>
            <input type="number" min="0" max="600" value="${item.rest_seconds || 60}" data-field="rest_seconds">
          </div>
          <div>
            <span class="inline-field-label left">Observação</span>
            <input type="text" class="notes-input" placeholder="Opcional..." value="${escapeHtml(item.notes || '')}" data-field="notes">
          </div>
          <button type="button" class="btn-danger btn-sm" data-delete-item="${item.id}" title="Remover">✕</button>
        </div>
      `;
    }).join('');
  }

  function renderCatalogList() {
    if (!catalogItemsList) return;
    const term = catalogSearchTerm.trim();
    if (!term) {
      catalogItemsList.innerHTML = '<div class="empty-state">Digite o nome ou nº do aparelho acima para buscar.</div>';
      return;
    }

    const lower = term.toLowerCase();
    const filtered = state.allExercises.filter(ex =>
      ex.name.toLowerCase().includes(lower) || String(ex.machine_number).toLowerCase().includes(lower)
    );

    if (!filtered.length) {
      catalogItemsList.innerHTML = `
        <div class="empty-state" style="padding: 16px 10px;">
          Nenhum aparelho para <strong>"${escapeHtml(term)}"</strong>.<br><br>
          <button type="button" class="btn-primary btn-sm" style="width:100%;" id="quick-create-ex-btn">
            + Cadastrar "${escapeHtml(term)}"
          </button>
        </div>`;
      document.getElementById('quick-create-ex-btn')?.addEventListener('click', async () => {
        await closeBuilderModal();
        if (!state.hasUnsavedPlanChanges) callbacks.onQuickCreateExercise(term);
      });
      return;
    }

    catalogItemsList.innerHTML = filtered.slice(0, 12).map(ex => `
      <div class="lib-item-card">
        <div class="lib-item-info">
          <strong>#${escapeHtml(ex.machine_number)} — ${escapeHtml(ex.name)}</strong>
          <span>${escapeHtml(ex.muscle_group)}${ex.equipment_notes ? ` • Req: ${escapeHtml(ex.equipment_notes)}` : ''}</span>
        </div>
        <button type="button" class="btn-primary btn-sm" data-quick-add="${ex.id}">+ Add</button>
      </div>
    `).join('');

    catalogItemsList.querySelectorAll('[data-quick-add]').forEach(btn => {
      btn.addEventListener('click', () => stageAddExercise(btn.dataset.quickAdd));
    });
  }

  function renderTemplatesList() {
    if (!templatesListEl) return;
    const term = templatesSearchTerm.trim().toLowerCase();
    const base = term
      ? allTemplates
      : (allTemplates.filter(t => t.split_type === activeSplitType).length
          ? allTemplates.filter(t => t.split_type === activeSplitType)
          : allTemplates);

    const filtered = base.filter(tpl =>
      !term ||
      (tpl.name || '').toLowerCase().includes(term) ||
      (tpl.split_type || '').toLowerCase().includes(term)
    );

    if (!filtered.length) {
      templatesListEl.innerHTML = '<div class="empty-state">Nenhum modelo encontrado.</div>';
      return;
    }

    templatesListEl.innerHTML = filtered.map(tpl => `
      <div class="template-card">
        <div class="template-card-top">
          <strong>${escapeHtml(tpl.name)}</strong>
          <span class="badge badge-red">${escapeHtml(tpl.split_type)}</span>
        </div>
        <button type="button" class="btn-dark btn-sm" style="width:100%; margin-top:6px;" data-apply-tpl="${tpl.id}" data-split="${tpl.split_type}">
          Importar Modelo
        </button>
      </div>
    `).join('');

    templatesListEl.querySelectorAll('[data-apply-tpl]').forEach(btn => {
      btn.addEventListener('click', () => stageTemplateToStudent(btn.dataset.applyTpl, btn.dataset.split));
    });
  }

  async function loadStudentPlansIntoModal(studentId) {
    if (dayExercisesEditor) {
      dayExercisesEditor.innerHTML = '<div class="empty-state">Carregando exercícios...</div>';
    }

    const { data, error } = await supabase
      .from('workout_plans')
      .select(`
        id, exercise_id, division, division_label, sets, reps, rest_seconds, notes, created_at,
        exercises ( name, machine_number, muscle_group, equipment_notes )
      `)
      .eq('student_id', studentId);

    if (error) {
      if (dayExercisesEditor) dayExercisesEditor.innerHTML = `<div class="empty-state">Erro: ${escapeHtml(error.message)}</div>`;
      return;
    }

    currentStudentPlans = (data || []).map(item => ({ ...item, isNew: false }));
    originalStudentPlans = JSON.parse(JSON.stringify(currentStudentPlans));
    deletedPlanIds = [];

    if (currentStudentPlans.length > 0) {
      activeSplitType = inferSplitFromDivisions(currentStudentPlans.map(p => p.division));
      if (planSplitSelect) planSplitSelect.value = activeSplitType;
    }
    activeDay = 'A';
    setUnsavedState(false);
    renderDayTabs();
    renderDayEditor();
  }

  function stageAddExercise(exerciseId) {
    if (!editingStudentId) return;
    const ex = state.allExercises.find(item => String(item.id) === String(exerciseId));
    if (!ex) return;

    const currentLabel = divisionLabelInput?.value.trim() || getActiveDivisionLabel() || null;
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    currentStudentPlans.push({
      id: tempId,
      isNew: true,
      student_id: editingStudentId,
      exercise_id: ex.id,
      division: activeDay,
      division_label: currentLabel,
      sets: 3,
      reps: '10-12',
      rest_seconds: 60,
      notes: null,
      exercises: {
        name: ex.name,
        machine_number: ex.machine_number,
        muscle_group: ex.muscle_group,
        equipment_notes: ex.equipment_notes || null
      }
    });

    setUnsavedState(true);
    renderDayTabs();
    renderDayEditor();
  }

  async function stageTemplateToStudent(templateId, splitType) {
    if (!editingStudentId) return;

    if (currentStudentPlans.length > 0) {
      const ok = await showConfirmDialog(
        'Substituir Ficha Atual?',
        'Deseja substituir os exercícios atuais pelo modelo selecionado (será gravado ao clicar em Salvar Ficha)?'
      );
      if (!ok) return;
      originalStudentPlans.forEach(p => {
        if (!deletedPlanIds.includes(p.id)) deletedPlanIds.push(p.id);
      });
    }

    const { data: items, error } = await supabase
      .from('workout_template_items')
      .select('*')
      .eq('template_id', templateId);

    if (error || !items?.length) {
      showToast('Erro no Modelo', 'Não foi possível carregar os itens deste modelo.', 'delete');
      return;
    }

    currentStudentPlans = items.map((it, idx) => {
      const ex = state.allExercises.find(e => String(e.id) === String(it.exercise_id));
      return {
        id: `temp_tpl_${Date.now()}_${idx}`,
        isNew: true,
        student_id: editingStudentId,
        exercise_id: it.exercise_id,
        division: it.division,
        division_label: null,
        sets: it.sets,
        reps: it.reps,
        rest_seconds: it.rest_seconds || 60,
        notes: it.notes || null,
        exercises: ex ? {
          name: ex.name,
          machine_number: ex.machine_number,
          muscle_group: ex.muscle_group,
          equipment_notes: ex.equipment_notes || null
        } : { name: 'Exercício', machine_number: '—' }
      };
    });

    activeSplitType = splitType;
    if (planSplitSelect) planSplitSelect.value = splitType;
    activeDay = 'A';
    setUnsavedState(true);
    renderDayTabs();
    renderDayEditor();
  }

  /* ==========================================================================
     BLOCO: LISTENERS DA LISTA, FILTROS E BOTÕES DO MODAL
     ========================================================================== */
  studentsListEl?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-select-student]');
    if (card) {
      selectedStudentId = card.dataset.selectStudent;
      renderStudentsDirectory();
      renderStudentPreview(selectedStudentId, true);
    }
  });

  [searchInput, statusFilter, splitFilter].forEach(el => {
    el?.addEventListener('input', renderStudentsDirectory);
    el?.addEventListener('change', renderStudentsDirectory);
  });

  dayExercisesEditor?.addEventListener('input', (e) => {
    const row = e.target.closest('.plan-edit-row');
    const field = e.target.dataset.field;
    if (!row || !field) return;

    const target = currentStudentPlans.find(p => String(p.id) === String(row.dataset.itemId));
    if (!target) return;

    if (field === 'sets') target.sets = Math.max(1, parseInt(e.target.value, 10) || 1);
    else if (field === 'rest_seconds') target.rest_seconds = Math.max(0, parseInt(e.target.value, 10) || 0);
    else if (field === 'reps') target.reps = e.target.value.trim() || '12';
    else if (field === 'notes') target.notes = e.target.value.trim() || null;

    setUnsavedState(true);
  });

  dayExercisesEditor?.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-item]');
    if (!delBtn) return;

    const itemId = String(delBtn.dataset.deleteItem);
    const target = currentStudentPlans.find(p => String(p.id) === itemId);
    if (!target) return;

    if (!target.isNew && !deletedPlanIds.includes(target.id)) {
      deletedPlanIds.push(target.id);
    }

    currentStudentPlans = currentStudentPlans.filter(p => String(p.id) !== itemId);
    setUnsavedState(true);
    renderDayTabs();
    renderDayEditor();
  });

  cancelWorkoutBatchBtn?.addEventListener('click', async () => {
    const ok = await showConfirmDialog(
      'Cancelar Alterações?',
      'Deseja descartar todas as alterações não salvas desta ficha?'
    );
    if (!ok) return;
    restoreFromOriginalSnapshot();
    showToast('Alterações Canceladas', 'A ficha voltou ao estado salvo.', 'update');
  });

  saveWorkoutBatchBtn?.addEventListener('click', async () => {
    if (!editingStudentId) return;

    saveWorkoutBatchBtn.disabled = true;
    saveWorkoutBatchBtn.textContent = 'Salvando...';

    const student = state.allStudents.find(s => String(s.id) === String(editingStudentId));
    const studentName = student?.full_name || 'Aluno';
    const hadPreviousPlan = originalStudentPlans.length > 0;
    const logsToRecord = [];

    try {
      if (deletedPlanIds.length > 0) {
        deletedPlanIds.forEach(delId => {
          const oldItem = originalStudentPlans.find(o => String(o.id) === String(delId));
          const ex = Array.isArray(oldItem?.exercises) ? oldItem.exercises[0] : oldItem?.exercises;
          if (oldItem) {
            logsToRecord.push({
              actionType: 'Remoção',
              where: `Ficha: ${studentName} (Treino ${oldItem.division})`,
              what: `Exercício removido: ${ex?.name || 'Aparelho'}`,
              before: `${oldItem.sets}x${oldItem.reps}`
            });
          }
        });

        const { error: delErr } = await supabase.from('workout_plans').delete().in('id', deletedPlanIds);
        if (delErr) throw delErr;
      }

      const newItems = currentStudentPlans.filter(p => p.isNew);
      if (newItems.length > 0) {
        const preservedCreatedAt = originalStudentPlans[0]?.created_at || new Date().toISOString();
        const insertPayload = newItems.map(item => ({
          student_id: editingStudentId,
          exercise_id: item.exercise_id,
          division: item.division,
          division_label: item.division_label || null,
          sets: item.sets,
          reps: item.reps,
          rest_seconds: item.rest_seconds,
          notes: item.notes,
          created_at: preservedCreatedAt
        }));

        const { error: insErr } = await supabase.from('workout_plans').insert(insertPayload);
        if (insErr) throw insErr;

        newItems.forEach(item => {
          const ex = Array.isArray(item.exercises) ? item.exercises[0] : item.exercises;
          logsToRecord.push({
            actionType: 'Adição',
            where: `Ficha: ${studentName} (Treino ${item.division})`,
            what: `Novo exercício: ${ex?.name || 'Aparelho'}`,
            after: `${item.sets}x${item.reps} (${item.rest_seconds}s)`
          });
        });
      }

      const existingItems = currentStudentPlans.filter(p => !p.isNew);
      const updatePromises = [];

      existingItems.forEach(item => {
        const orig = originalStudentPlans.find(o => String(o.id) === String(item.id));
        const ex = Array.isArray(item.exercises) ? item.exercises[0] : item.exercises;

        if (orig) {
          const changed =
            orig.sets !== item.sets ||
            orig.reps !== item.reps ||
            orig.rest_seconds !== item.rest_seconds ||
            (orig.notes || '') !== (item.notes || '') ||
            (orig.division_label || '') !== (item.division_label || '');

          if (changed) {
            logsToRecord.push({
              actionType: 'Alteração',
              where: `Ficha: ${studentName} (Treino ${item.division})`,
              what: `Editado: ${ex?.name || 'Exercício'}`,
              before: `${orig.sets}x${orig.reps} (${orig.rest_seconds}s)`,
              after: `${item.sets}x${item.reps} (${item.rest_seconds}s)`
            });
          }
        }

        updatePromises.push(
          supabase
            .from('workout_plans')
            .update({
              sets: item.sets,
              reps: item.reps,
              rest_seconds: item.rest_seconds,
              notes: item.notes,
              division_label: item.division_label || null
            })
            .eq('id', item.id)
        );
      });

      if (updatePromises.length > 0) {
        const results = await Promise.all(updatePromises);
        const updErr = results.find(r => r.error)?.error;
        if (updErr) throw updErr;
      }

      for (const entry of logsToRecord) {
        await recordAuditLog(entry);
      }

      await loadStudentPlansIntoModal(editingStudentId);
      await reloadAllPlansIndex();
      await callbacks.onPlansMutated();
      showToast(
        hadPreviousPlan ? 'Ficha Atualizada!' : 'Ficha Criada!',
        'Todas as alterações foram gravadas com sucesso.',
        hadPreviousPlan ? 'update' : 'create'
      );
    } catch (err) {
      saveWorkoutBatchBtn.disabled = false;
      saveWorkoutBatchBtn.textContent = 'Salvar Ficha *';
      showToast('Erro ao Salvar', err?.message || 'Falha ao gravar alterações.', 'delete');
    }
  });

  divisionLabelInput?.addEventListener('input', () => {
    const newLabel = divisionLabelInput.value.trim() || null;
    currentStudentPlans
      .filter(p => p.division === activeDay)
      .forEach(item => { item.division_label = newLabel; });
    renderDayTabs();
    setUnsavedState(true);
  });

  catalogSearchInput?.addEventListener('input', (e) => {
    catalogSearchTerm = e.target.value;
    renderCatalogList();
  });

  templatesSearchInput?.addEventListener('input', (e) => {
    templatesSearchTerm = e.target.value;
    renderTemplatesList();
  });

  planSplitSelect?.addEventListener('change', () => {
    activeSplitType = planSplitSelect.value;
    activeDay = 'A';
    renderDayTabs();
    renderDayEditor();
    renderTemplatesList();
  });

  saveTemplateBtn?.addEventListener('click', async () => {
    if (!editingStudentId || !currentStudentPlans.length) {
      showToast('Ficha Vazia', 'Adicione exercícios antes de salvar como modelo.', 'delete');
      return;
    }
    if (state.hasUnsavedPlanChanges) {
      showToast('Salve a ficha primeiro', 'Clique em "Salvar Ficha *" antes de exportar como modelo.', 'update');
      return;
    }

    const templateName = prompt(`Nome do novo modelo (${activeSplitType}):`, `Treino ${activeSplitType} Personalizado`);
    if (!templateName || !templateName.trim()) return;

    const { data: newTpl, error: tplError } = await supabase
      .from('workout_templates')
      .insert([{
        name: templateName.trim(),
        split_type: activeSplitType,
        description: `Modelo ${activeSplitType} criado pelo instrutor`
      }])
      .select()
      .single();

    if (tplError || !newTpl) {
      showToast('Erro ao Salvar Modelo', tplError?.message || 'Falha inesperada.', 'delete');
      return;
    }

    await supabase.from('workout_template_items').insert(
      currentStudentPlans.map(p => ({
        template_id: newTpl.id,
        exercise_id: p.exercise_id,
        division: p.division,
        sets: p.sets,
        reps: p.reps,
        rest_seconds: p.rest_seconds || 60,
        notes: p.notes || null
      }))
    );

    await recordAuditLog({
      actionType: 'Adição',
      where: 'Biblioteca de Modelos',
      what: `Novo modelo padrão criado (${activeSplitType})`,
      after: templateName.trim()
    });

    showToast('Modelo Salvo!', 'Novo modelo adicionado à biblioteca.', 'create');
    await loadTemplates();
  });

  async function loadTemplates() {
    const { data, error } = await supabase
      .from('workout_templates')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error) {
      allTemplates = data || [];
      renderTemplatesList();
    }
  }

  return {
    loadTemplates,
    renderCatalogList,
    reloadAllPlansIndex,
    openForStudent: async (studentId) => {
      await openBuilderModal(studentId);
    },
    discardUnsavedChanges: () => {
      restoreFromOriginalSnapshot();
    },
    clearIfDeletedStudent: (studentId) => {
      if (String(selectedStudentId) === String(studentId)) {
        selectedStudentId = null;
        closeMobilePreviewModal();
        renderStudentPreview(null, false);
      }
      reloadAllPlansIndex();
    }
  };
}