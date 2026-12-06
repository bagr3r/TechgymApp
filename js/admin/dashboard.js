/* ==========================================================================
   BLOCO: MÉTRICAS DO DASHBOARD E GRÁFICO COMPLETO DE MENSALIDADES
   ========================================================================== */
import { supabase } from '../config.js';
import { escapeHtml } from './ui.js';

const ALL_PLAN_TYPES = [
  'Mensal',
  'Trimestral',
  'Semestral',
  'Anual',
  'Gympass / Wellhub',
  'TotalPass'
];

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

function getBarColorClass(count, maxCount) {
  if (count <= 0 || maxCount <= 0) return '';
  const ratio = count / maxCount;
  if (ratio >= 0.75) return 'bar-tier-high';
  if (ratio >= 0.4) return 'bar-tier-mid';
  return 'bar-tier-low';
}

function renderFilteredDashboardContent() {
  const filtered = getFilteredStudents();

  const chartContainer = document.getElementById('plans-chart');
  const topPlanFooter = document.getElementById('dash-top-plan-footer');

  const planCounts = {};
  ALL_PLAN_TYPES.forEach(type => { planCounts[type] = 0; });

  filtered.forEach(st => {
    const plan = (st.plan_type || 'Mensal').trim();
    planCounts[plan] = (planCounts[plan] || 0) + 1;
  });

  const allEntries = Object.entries(planCounts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return ALL_PLAN_TYPES.indexOf(a[0]) - ALL_PLAN_TYPES.indexOf(b[0]);
  });

  const maxCount = Math.max(...allEntries.map(([, c]) => c), 0);

  if (chartContainer) {
    chartContainer.innerHTML = allEntries.map(([planName, count]) => {
      const pct = maxCount > 0 && count > 0 ? Math.max(8, Math.round((count / maxCount) * 100)) : 0;
      const tierClass = getBarColorClass(count, maxCount);

      return `
        <div class="chart-row ${count === 0 ? 'chart-row-zero' : ''}">
          <div class="chart-row-head">
            <span class="chart-plan-name">${escapeHtml(planName)}</span>
            <span class="chart-plan-count ${count === 0 ? 'is-zero' : ''}">
              ${count === 0 ? '0' : `${count} ${count === 1 ? 'aluno' : 'alunos'}`}
            </span>
          </div>
          <div class="chart-track">
            ${count > 0 ? `<div class="chart-fill ${tierClass}" style="width: ${pct}%;"></div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  if (topPlanFooter) {
    const topEntry = allEntries.find(([, c]) => c > 0);
    const topLabel = topEntry
      ? `${escapeHtml(topEntry[0])} (${topEntry[1]} ${topEntry[1] === 1 ? 'aluno' : 'alunos'})`
      : 'Nenhum aluno neste filtro';
    topPlanFooter.innerHTML = `<span>Plano mais usado no filtro:</span> <strong>${topLabel}</strong>`;
  }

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
          <div style="font-size:0.78rem; color:var(--text-secondary); margin-top:2px;">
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