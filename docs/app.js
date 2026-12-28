(function () {
  'use strict';

  const SMALL = 500; // abaixo disto o recorte é apresentado como indicativo
  const FILTERS = {
    class: 'Classe',
    travel_type: 'Tipo de viagem',
    customer_type: 'Fidelidade',
    gender: 'Gênero',
    age_group: 'Faixa de idade',
    distance_group: 'Distância do voo',
  };
  const NODATA = 'sem dados';
  const $ = (id) => document.getElementById(id);
  const selected = {};
  let data, base, profile = 'travel_type';

  /* ---------- formatação ---------- */
  const int = (v) => v.toLocaleString('pt-BR');
  const dec = (v, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const ratio = (a, b) => (b ? a / b : null);
  const pct = (v) => (v === null ? NODATA : `${dec(v * 100)}%`);
  const score = (v) => (v === null ? NODATA : dec(v, 2));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const labelOf = (dim, value) => data.filters[dim].find((o) => o.value === value).label;

  // Diferença entre taxas, em pontos percentuais, com direção explícita.
  function pp(value, ref) {
    const d = (value - ref) * 100;
    if (Math.abs(d) < 0.05) return 'em linha com';
    return `${dec(Math.abs(d))} p.p. ${d > 0 ? 'acima de' : 'abaixo de'}`;
  }
  function gap(value, ref) {
    const d = value - ref;
    if (Math.abs(d) < 0.005) return 'igual à média geral';
    return `${dec(Math.abs(d), 2)} ${d > 0 ? 'acima' : 'abaixo'} da média geral`;
  }

  /* ---------- agregação: somar primeiro, dividir depois ---------- */
  const matches = (cell, ignore) =>
    Object.entries(selected).every(([dim, value]) => dim === ignore || cell[dim] === value);

  function sum(cells) {
    const t = { n: 0, sat: 0, delays: {}, scores: {} };
    data.metadata.delay_groups.forEach((g) => (t.delays[g] = { n: 0, sat: 0 }));
    data.metadata.services.forEach((s) => (t.scores[s.key] = { sum: 0, count: 0, zeros: 0 }));
    for (const c of cells) {
      t.n += c.n;
      t.sat += c.sat;
      for (const g in t.delays) {
        t.delays[g].n += c.delay_buckets[g].n;
        t.delays[g].sat += c.delay_buckets[g].sat;
      }
      for (const k in t.scores) {
        t.scores[k].sum += c.scores[k].sum;
        t.scores[k].count += c.scores[k].count;
        t.scores[k].zeros += c.scores[k].zeros;
      }
    }
    return t;
  }

  const pooledScore = (t) => {
    const all = Object.values(t.scores);
    return ratio(all.reduce((a, s) => a + s.sum, 0), all.reduce((a, s) => a + s.count, 0));
  };

  // Atraso > 0 entre os passageiros com informação (as três últimas faixas antes de "Sem informação").
  function delayStats(t) {
    const [onTime, ...rest] = data.metadata.delay_groups;
    const late = rest.slice(0, -1).reduce((a, g) => ({ n: a.n + t.delays[g].n, sat: a.sat + t.delays[g].sat }), { n: 0, sat: 0 });
    return { onTime: t.delays[onTime], late, known: t.delays[onTime].n + late.n };
  }

  const serviceRows = (t) =>
    data.metadata.services.map((s) => {
      const v = t.scores[s.key];
      return { ...s, ...v, general: s.mean, avg: ratio(v.sum, v.count), zeroShare: ratio(v.zeros, t.n) };
    });

  /* ---------- componentes ---------- */
  function donut(parts, center, caption) {
    const total = parts.reduce((a, p) => a + p.value, 0);
    const C = 2 * Math.PI * 52;
    let offset = 0;
    const arcs = parts.filter((p) => p.value).map((p) => {
      const len = (p.value / total) * C;
      const gapLen = p.value === total ? 0 : 2;
      const arc = `<circle cx="65" cy="65" r="52" stroke="var(--${p.color})" stroke-dasharray="${Math.max(len - gapLen, 0.5)} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 65 65)" data-tip="${esc(p.tip)}"></circle>`;
      offset += len;
      return arc;
    }).join('');
    const label = parts.map((p) => `${p.label}: ${pct(ratio(p.value, total))}`).join(', ');
    return `<svg class="donut" viewBox="0 0 130 130" role="img" aria-label="${esc(total ? label : NODATA)}">
      <circle cx="65" cy="65" r="52" stroke="var(--track)"></circle>${arcs}
      <text x="65" y="66" font-size="${total ? 21 : 14}" font-weight="700">${center}</text>
      <text x="65" y="82" font-size="10">${caption}</text></svg>`;
  }

  const legend = (items) =>
    `<ul class="legend">${items.map((i) => `<li><i style="background:var(--${i.color})"></i><span>${esc(i.label)}<small>${i.detail}</small></span><strong>${i.value}</strong></li>`).join('')}</ul>`;

  function renderKpis(t) {
    const rate = ratio(t.sat, t.n);
    const general = data.metadata.satisfaction_rate;
    const avg = pooledScore(t);
    const d = delayStats(t);
    const baseDelay = delayStats(base);
    const cards = [
      ['👥', 'purple', 'Passageiros no recorte', int(t.n), t.n ? `${pct(ratio(t.n, data.metadata.total_records))} da base` : NODATA],
      ['☺', 'mint', 'Taxa de satisfação', pct(rate), rate === null ? NODATA : `${pp(rate, general)} ${pct(general)} geral`],
      ['★', 'purple', 'Nota média dos serviços', score(avg), avg === null ? NODATA : gap(avg, pooledScore(base))],
      ['◷', 'coral', 'Com atraso na chegada', pct(ratio(d.late.n, d.known)), `Geral: ${pct(ratio(baseDelay.late.n, baseDelay.known))} · entre os informados`],
    ];
    $('visao').innerHTML = cards.map(([icon, color, title, value, note]) =>
      `<article class="card kpi"><span class="kpi-icon ${color}" aria-hidden="true">${icon}</span><div><strong>${value}</strong><h2>${title}</h2><p>${note}</p></div></article>`).join('');
  }

  function renderDelays(t) {
    $('delayChart').innerHTML = `<div class="columns">${data.metadata.delay_groups.map((g) => {
      const b = t.delays[g];
      const rate = ratio(b.sat, b.n);
      const general = ratio(base.delays[g].sat, base.delays[g].n);
      const tip = `${g}\nSatisfação: ${pct(rate)}\nBase completa: ${pct(general)}\nPassageiros: ${int(b.n)}${b.n && b.n < SMALL ? '\nAmostra pequena' : ''}`;
      const top = Math.max(rate ?? 0, general ?? 0) * 100;
      return `<div class="column" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}">
        <div class="plot"><div class="area"><strong style="bottom:calc(${top}% + 4px)">${pct(rate)}</strong>${rate === null ? '' : `<span class="bar" style="height:${rate * 100}%"></span>`}${general === null ? '' : `<span class="ref" style="bottom:${general * 100}%"></span>`}</div></div>
        <small>${esc(g)}<br>n = ${int(b.n)}${b.n && b.n < SMALL ? ' ⚠' : ''}</small></div>`;
    }).join('')}</div>`;
  }

  function renderDonuts(t) {
    const parts = [
      { label: 'Satisfeitos', color: 'mint', value: t.sat },
      { label: 'Não satisfeitos', color: 'coral', value: t.n - t.sat },
    ].map((p) => ({ ...p, tip: `${p.label}\n${int(p.value)} passageiros (${pct(ratio(p.value, t.n))})` }));
    $('satDonut').innerHTML = donut(parts, pct(ratio(t.sat, t.n)), t.n ? 'satisfeitos' : '') +
      legend(parts.map((p) => ({ ...p, value: pct(ratio(p.value, t.n)), detail: `${int(p.value)} passageiros` })));

    const colors = ['purple', 'coral'];
    const segments = data.filters[profile].map((option, i) => {
      const s = sum(data.cube.filter((c) => matches(c) && c[profile] === option.value));
      return { label: option.label, color: colors[i], value: s.n, rate: ratio(s.sat, s.n) };
    });
    segments.forEach((s) => (s.tip = `${s.label}\n${int(s.value)} passageiros\nSatisfação: ${pct(s.rate)}`));
    $('profileDonut').innerHTML = donut(segments, t.n ? int(t.n) : NODATA, t.n ? 'passageiros' : '') +
      legend(segments.map((s) => ({ ...s, value: pct(ratio(s.value, t.n)), detail: `satisfação: ${pct(s.rate)}` })));
  }

  function renderServices(t) {
    const rows = serviceRows(t).sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
    $('serviceChart').innerHTML = rows.map((r) => {
      const tip = `${r.label}\nMédia no recorte: ${score(r.avg)}\nMédia geral: ${score(r.general)}\nNotas válidas: ${int(r.count)}\nNota 0 (não avaliado): ${int(r.zeros)} (${pct(r.zeroShare)})`;
      return `<div class="hbar" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><span>${esc(r.label)}</span>
        <div class="track">${r.avg === null ? '' : `<span class="fill" style="width:${(r.avg / 5) * 100}%"></span>`}<i class="mark" style="left:${(r.general / 5) * 100}%"></i></div>
        <strong>${score(r.avg)}</strong></div>`;
    }).join('');
    $('serviceTable').innerHTML = `<table><thead><tr><th>Serviço</th><th>Média</th><th>Geral</th><th>Válidas</th><th>Notas 0</th><th>% 0</th></tr></thead><tbody>${
      rows.map((r) => `<tr><td>${esc(r.label)}</td><td>${score(r.avg)}</td><td>${score(r.general)}</td><td>${int(r.count)}</td><td>${int(r.zeros)}</td><td>${pct(r.zeroShare)}</td></tr>`).join('')
    }</tbody></table>`;
  }

  function renderClasses() {
    $('classNote').textContent = selected.class
      ? 'Comparação: aplica os demais filtros e mostra as três classes.'
      : 'Satisfação e passageiros por classe no recorte.';
    $('classCard').innerHTML = data.filters.class.map((o) => {
      const s = sum(data.cube.filter((c) => matches(c, 'class') && c.class === o.value));
      const rate = ratio(s.sat, s.n);
      const off = selected.class && selected.class !== o.value;
      return `<div class="class-row${off ? ' off' : ''}"><header><span>${esc(o.label)}${selected.class === o.value ? ' ✓' : ''}<br><small>n = ${int(s.n)}${s.n && s.n < SMALL ? ' ⚠ amostra pequena' : ''}</small></span><strong>${pct(rate)}</strong></header>
        <div class="track">${rate === null ? '' : `<span class="fill" style="width:${rate * 100}%"></span>`}</div></div>`;
    }).join('');
  }

  // Segmento (dimensão ainda não filtrada) com o maior déficit ponderado pelo número de passageiros.
  function weakestSegment(cells, t) {
    const rate = t.sat / t.n;
    let worst = null;
    for (const dim of Object.keys(FILTERS)) {
      if (selected[dim]) continue;
      for (const option of data.filters[dim]) {
        const s = sum(cells.filter((c) => c[dim] === option.value));
        if (s.n < SMALL) continue;
        const r = s.sat / s.n;
        const impact = (rate - r) * s.n;
        if (rate - r > 0.01 && (!worst || impact > worst.impact)) {
          worst = { name: `${FILTERS[dim]}: ${option.label}`, rate: r, n: s.n, impact };
        }
      }
    }
    return worst;
  }

  function renderReading(cells, t) {
    const el = $('leitura');
    const active = Object.entries(selected).map(([d, v]) => `${FILTERS[d]}: ${labelOf(d, v)}`);
    const scope = active.length ? active.join(' · ') : 'Base completa, sem filtros';
    if (!t.n) {
      el.innerHTML = `<h2>Leitura do recorte</h2><p>${esc(scope)}</p><p class="alert">Sem dados para esta combinação. Remova um ou mais filtros.</p>`;
      return;
    }
    const rate = t.sat / t.n;
    const general = data.metadata.satisfaction_rate;
    const small = t.n < SMALL;
    const rows = serviceRows(t).filter((r) => r.avg !== null);
    const sorted = [...rows].sort((a, b) => b.avg - a.avg);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    // Prioridade: maior queda em relação à média geral; sem queda, a menor nota.
    const byGap = [...rows].sort((a, b) => a.avg - a.general - (b.avg - b.general))[0];
    const priority = byGap && byGap.avg - byGap.general < -0.05 ? byGap : worst;

    const versus = (r) => (active.length ? ` (${gap(r.avg, r.general)})` : '');
    const findings = [];
    const actions = [];
    if (best) {
      findings.push(`Melhor serviço: <b>${esc(best.label)}</b>, ${score(best.avg)}${versus(best)}.`);
      findings.push(`Pior serviço: <b>${esc(worst.label)}</b>, ${score(worst.avg)}${versus(worst)}.`);
      actions.push(`Investigar e tratar <b>${esc(priority.label)}</b> neste público: nota ${score(priority.avg)}, ${priority === worst ? 'a menor entre os serviços' : gap(priority.avg, priority.general)}, com ${int(priority.count)} avaliações.`);
    }

    const d = delayStats(t);
    if (d.onTime.n && d.late.n) {
      const on = d.onTime.sat / d.onTime.n;
      const late = d.late.sat / d.late.n;
      const weak = d.onTime.n < SMALL || d.late.n < SMALL;
      findings.push(`Atraso na chegada está associado a satisfação de <b>${pct(late)}</b>, ${pp(late, on)} ${pct(on)} sem atraso${weak ? ' (indicativo: grupo pequeno)' : ''}.`);
      if (!weak && on - late >= 0.02) {
        actions.push(`Reforçar aviso e atendimento aos ${int(d.late.n)} passageiros com atraso e acompanhar a satisfação desse grupo.`);
      }
    }

    const segment = weakestSegment(cells, t);
    if (segment) {
      findings.push(`Ponto de atenção: <b>${esc(segment.name)}</b>, ${pct(segment.rate)} de satisfação, ${pp(segment.rate, rate)} ${pct(rate)} do recorte (n = ${int(segment.n)}).`);
      actions.push(`Desenhar uma ação para <b>${esc(segment.name)}</b>, começando por ouvir esse público sobre os serviços de pior nota.`);
    }

    const advice = small
      ? ['Não decidir investimento com este recorte. Ampliar os filtros ou investigar os casos antes de agir.']
      : actions;

    el.innerHTML = `<h2>Leitura do recorte</h2>
      <p>${esc(scope)}</p>
      <p><b>${int(t.n)}</b> passageiros (${pct(t.n / data.metadata.total_records)} da base), com <b>${pct(rate)}</b> de satisfação${active.length ? `: ${pp(rate, general)} ${pct(general)} geral` : ''}.</p>
      ${small ? `<p class="alert">⚠ Recorte pequeno (n &lt; ${SMALL}). Trate as conclusões como indicativas.</p>` : ''}
      <h3>Achados</h3><ul>${findings.map((f) => `<li>${f}</li>`).join('')}</ul>
      <h3>Recomendações</h3><ol>${advice.map((a) => `<li>${a}</li>`).join('')}</ol>`;
  }

  function render() {
    hideTip();
    const cells = data.cube.filter((c) => matches(c));
    const t = sum(cells);
    const active = Object.entries(selected);
    $('chips').innerHTML = active.length
      ? active.map(([d, v]) => `<span class="chip">${FILTERS[d]}: ${esc(labelOf(d, v))}</span>`).join('')
      : '<span class="chip">Base completa</span>';
    $('filterCount').textContent = active.length ? `(${active.length})` : '';
    renderKpis(t);
    renderDelays(t);
    renderDonuts(t);
    renderServices(t);
    renderClasses();
    renderReading(cells, t);
  }

  /* ---------- interação ---------- */
  const tooltip = $('tooltip');
  function hideTip() { tooltip.hidden = true; }
  function showTip(target, x, y) {
    tooltip.textContent = target.dataset.tip;
    tooltip.hidden = false;
    const { width, height } = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - width - 8))}px`;
    tooltip.style.top = `${y + 14 + height > innerHeight ? Math.max(8, y - height - 10) : y + 14}px`;
  }
  document.addEventListener('pointermove', (e) => {
    const target = e.target.closest('[data-tip]');
    if (target) showTip(target, e.clientX, e.clientY);
    else hideTip();
  });
  document.addEventListener('focusin', (e) => {
    const target = e.target.closest('[data-tip]');
    if (!target) return hideTip();
    const r = target.getBoundingClientRect();
    showTip(target, r.left + r.width / 2, r.top + r.height / 2);
  });
  addEventListener('scroll', hideTip, { passive: true });

  const themeButton = $('themeToggle');
  function labelTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeButton.textContent = dark ? '☀ Claro' : '☾ Escuro';
    themeButton.setAttribute('aria-label', `Mudar para o tema ${dark ? 'claro' : 'escuro'}`);
  }
  themeButton.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* armazenamento bloqueado */ }
    labelTheme();
  });
  labelTheme();

  function drawer(open, restoreFocus = true) {
    $('sidebar').classList.toggle('open', open);
    $('overlay').hidden = !open;
    $('openDrawer').setAttribute('aria-expanded', String(open));
    document.querySelector('.page').inert = open;
    if (open) $('closeDrawer').focus();
    else if (restoreFocus) $('openDrawer').focus();
  }
  $('openDrawer').addEventListener('click', () => drawer(true));
  $('closeDrawer').addEventListener('click', () => drawer(false));
  $('overlay').addEventListener('click', () => drawer(false));
  document.querySelector('nav').addEventListener('click', (e) => {
    if (e.target.closest('a') && $('sidebar').classList.contains('open')) drawer(false, false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    hideTip();
    if ($('sidebar').classList.contains('open')) drawer(false);
  });
  matchMedia('(max-width: 860px)').addEventListener('change', (e) => {
    if (!e.matches) drawer(false, false);
  });

  document.querySelectorAll('[data-profile]').forEach((button) =>
    button.addEventListener('click', () => {
      profile = button.dataset.profile;
      document.querySelectorAll('[data-profile]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      render();
    }));

  function setup() {
    $('filterFields').innerHTML = Object.entries(FILTERS).map(([dim, title]) =>
      `<label class="field">${title}<select data-dim="${dim}"><option value="">Todos</option>${
        data.filters[dim].map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')
      }</select></label>`).join('');
    $('filters').addEventListener('change', (e) => {
      const { dim } = e.target.dataset;
      if (e.target.value) selected[dim] = e.target.value;
      else delete selected[dim];
      render();
    });
    $('clear').addEventListener('click', () => {
      $('filters').reset();
      Object.keys(selected).forEach((d) => delete selected[d]);
      render();
    });

    const m = data.metadata;
    const missing = base.delays[m.delay_groups[m.delay_groups.length - 1]].n;
    $('footer').innerHTML = `<p><b>Nota metodológica.</b> Fonte: ${esc(m.source)}, ${int(m.total_records)} passageiros. Notas 0 são tratadas como "não avaliado" e ficam fora das médias. ${int(missing)} registros sem atraso de chegada aparecem como "Sem informação" e seguem nas contagens gerais.</p>
      <p>Dados observacionais: as diferenças indicam associação, não causa. Gerado em ${new Date(m.generated_at).toLocaleDateString('pt-BR')}.</p>`;
  }

  fetch('data/summary.json')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((json) => {
      data = json;
      base = sum(data.cube);
      if (base.n !== data.metadata.total_records || base.sat !== data.metadata.satisfied) {
        throw new Error('totais do cubo não batem com metadata');
      }
      setup();
      $('status').hidden = true;
      $('dashboard').hidden = false;
      render();
    })
    .catch((error) => {
      $('status').textContent = `Não foi possível carregar os dados (${error.message}). Abra o painel por um servidor HTTP, não direto pelo arquivo.`;
    });
})();
