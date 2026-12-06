/* ==========================================================================
   BLOCO: MÉTRICAS DO DASHBOARD E FILTRO DINÂMICO POR KPI SELECIONADO
   ========================================================================== */
import { supabase } from '../config.js';
import { escapeHtml } from './ui.js';

let activeKpiFilter = 'active';
let cachedStudents = [];
let cachedPlanStudentIds = new Set();
let cachedOnOpenWorkout = null;
let listenersBound = false;

function bindKpiListeners() {
  if (listenersBound) return;
  listenersBound = true;

  document.querySelectorAll('[data-kpi-filter]').forEach(card => {
    const activate = () => {
      activeKpiFilter = card.dataset.kpiFilter;
      document.querySelectorAll('[data-kpi-filter]').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      renderFilteredDashboardContent();
    };

    card.addEventListener('click', activate);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });
}

function getFilteredStudents() {
  if (activeKpiFilter === 'with_plan') {
    return cachedStudents.filter(st => cachedPlanStudentIds.has(st.id));
  }
  if (activeKpiFilter === 'without_plan') {
    return cachedStudents.filter(st => !cachedPlanStudentIds.has(st.id));
  }
  return cachedStudents;
}

function renderFilteredDashboardContent() {
  const filtered = getFilteredStudents();

  // Atualiza gráfico de distribuição por plano conforme o KPI selecionado
  const chartContainer = document.getElementById('plans-chart');
  const topPlanFooter = document.getElementById('dash-top-plan-footer');
  const planCounts = {};

  filtered.forEach(st => {
    const plan = st.plan_type || 'Mensal';
    planCounts[plan] = (planCounts[plan] || 0) + 1;
  });

  const sortedPlans = Object.entries(planCounts).sort((a, b) => b[1] - a[1]);

  if (chartContainer) {
    if (!sortedPlans.length) {
      chartContainer.innerHTML = '<div class="empty-state">Nenhum aluno neste filtro.</div>';
    } else {
      const maxCount = sortedPlans[0][1] || 1;
      chartContainer.innerHTML = sortedPlans.map(([planName, count]) => {
        const pct = Math.round((count / maxCount) * 100);
        return `
          <div class="chart-row">
            <div class="chart-row-head">
              <span>${escapeHtml(planName)}</span>
              <span>${count} ${count === 1 ? 'aluno' : 'alunos'}</span>
            </div>
            <div class="chart-track">
              <div class="chart-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (topPlanFooter) {
    const topLabel = sortedPlans.length ? `${escapeHtml(sortedPlans[0][0])} (${sortedPlans[0][1]})` : 'Nenhum';
    topPlanFooter.innerHTML = `<span>Plano mais usado no filtro:</span> <strong>${topLabel}</strong>`;
  }

  // Atualiza lista lateral de alunos do filtro selecionado
  const titleEl = document.getElementById('dash-filtered-title');
  const countEl = document.getElementById('dash-filtered-count');
  const listEl = document.getElementById('dash-filtered-list');

  const titles = {
    active: 'Alunos Ativos',
    with_plan: 'Alunos com Ficha Cadastrada',
    without_plan: 'Alunos sem Ficha (Pendentes)'
  };

  if (titleEl) titleEl.textContent = titles[activeKpiFilter] || 'Alunos';
  if (countEl) countEl.textContent = String(filtered.length);
  if (!listEl) return;

  if (!filtered.length) {
    listEl.innerHTML = '<div class="empty-state">Nenhum aluno encontrado para este indicador.</div>';
    return;
  }

  listEl.innerHTML = filtered.map(st => {
    const hasPlan = cachedPlanStudentIds.has(st.id);
    return `
      <div class="pending-item">
        <div>
          <strong>${escapeHtml(st.full_name)}</strong>
          <div style="font-size:0.75rem; color:var(--text-secondary);">
            Plano: ${escapeHtml(st.plan_type || 'Mensal')} • ${hasPlan ? 'Tem ficha' : 'Aguardando ficha'}
          </div>
        </div>
        <button type="button" class="btn-sm ${hasPlan ? 'btn-dark' : 'btn-primary'}" data-dash-open-plan="${st.id}">
          ${hasPlan ? 'Editar Ficha' : 'Montar Ficha'}
        </button>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-dash-open-plan]').forEach(btn => {
    btn.addEventListener('click', () => cachedOnOpenWorkout?.(btn.dataset.dashOpenPlan));
  });
}

export async function refreshDashboardMetrics(allStudents, onOpenWorkout) {
  bindKpiListeners();
  cachedStudents = allStudents || [];
  cachedOnOpenWorkout = onOpenWorkout;

  const { data: planRows } = await supabase.from('workout_plans').select('student_id');
  cachedPlanStudentIds = new Set((planRows || []).map(p => p.student_id));

  const totalActive = cachedStudents.length;
  const withPlanCount = cachedStudents.filter(s => cachedPlanStudentIds.has(s.id)).length;
  const withoutPlanCount = Math.max(0, totalActive - withPlanCount);

  const elActive = document.getElementById('kpi-active-students');
  const elWith = document.getElementById('kpi-with-plan');
  const elWithout = document.getElementById('kpi-without-plan');

  if (elActive) elActive.textContent = String(totalActive);
  if (elWith) elWith.textContent = String(withPlanCount);
  if (elWithout) elWithout.textContent = String(withoutPlanCount);

  renderFilteredDashboardContent();
}