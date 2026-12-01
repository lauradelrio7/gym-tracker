'use strict';
(() => {
  const { workouts, exercises, illustrationQueries } = GymData;
  const { dayKey, parseDay } = GymStorage;
  const loaded = GymStorage.load();
  let state = loaded.data, storageBlocked = Boolean(loaded.error), storageWarning = loaded.error;
  let route = '', summary = '', toastTimer;
  const app = document.getElementById('app');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = value => Number(value).toLocaleString('ca-ES', { maximumFractionDigits: 2 });
  const date = value => new Date(value).toLocaleDateString('ca-ES', { day:'numeric', month:'long', year:'numeric' });
  const sessionDay = session => session.day || dayKey(new Date(session.date));
  const sessionLabel = session => session.day
    ? date(parseDay(session.day))
    : date(session.date) + ' · ' + new Date(session.date).toLocaleTimeString('ca-ES',{hour:'2-digit',minute:'2-digit'});
  const sorted = () => [...state.sessions].sort((a,b) => Date.parse(b.date)-Date.parse(a.date));
  const history = id => sorted().flatMap(s => s.exercises.filter(e => e.id === id).map(e => ({ ...e, date:s.day ? parseDay(s.day) : s.date, sessionId:s.id })));
  const exerciseCount = session => `${session.exercises.length} de ${workouts.find(w => w.id === session.workoutId).exercises.filter(id => !exercises[id].optional).length} exercicis`;
  const blankExercise = sets => sets.every(set => ['weight','reps','rir'].every(key => set[key] === ''));
  const totalSets = session => session.exercises.reduce((n,e) => n+e.sets.length,0);
  const icon = kind => `<svg class="nav-icon" viewBox="0 0 24 24" aria-hidden="true">${({home:'<path d="m3 10 9-7 9 7v10H3Z M9 20v-7h6v7"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',history:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',progress:'<path d="M4 4v16h16M7 15l5-5 3 2 5-7"/>',settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="white"/><circle cx="15" cy="17" r="3" fill="white"/>'})[kind]}</svg>`;
  function toast(message) { const el = document.getElementById('toast'); el.textContent = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.textContent = '',4500); }
  function persist(next = state, restore = false) {
    if (storageBlocked && !restore) { toast('Recupera una còpia des de Configuració abans de desar.'); return false; }
    try { GymStorage.save(next); state = next; storageBlocked = false; storageWarning = null; return true; }
    catch (error) { toast('No s’han pogut desar les dades. Exporta una còpia i comprova l’espai disponible.'); return false; }
  }
  function confirmAction(title, description, label = 'Confirmar') {
    const dialog = document.getElementById('confirm-dialog');
    document.getElementById('dialog-title').textContent = title;
    document.getElementById('dialog-description').textContent = description;
    document.getElementById('dialog-confirm').textContent = label;
    return new Promise(resolve => {
      const finish = result => { dialog.close(); dialog.oncancel = null; resolve(result); };
      document.getElementById('dialog-cancel').onclick = () => finish(false);
      document.getElementById('dialog-confirm').onclick = () => finish(true);
      dialog.oncancel = event => { event.preventDefault(); finish(false); };
      dialog.showModal();
    });
  }
  function recommendation(id) {
    const sessions = history(id), targets = exercises[id].targets;
    if (!sessions.length) return '→ Registra una sessió per rebre una recomanació.';
    const sets = sessions[0].sets;
    const below = entry => entry.sets.some((s,i) => s.reps < targets[i].min);
    if (below(sessions[0])) return sessions.length > 1 && below(sessions[1]) ? '↓ Revisa el pes: dues sessions per sota del rang. Considera reduir-lo.' : '→ Mantén el pes: intenta arribar al mínim de repeticions.';
    if (sets.every((s,i) => s.reps >= targets[i].max && s.rir >= targets[i].rir)) return '↑ Pots pujar pes la pròxima sessió.';
    const weights = [...new Set(sets.map(s => s.weight))];
    const weight = weights.length === 1 ? `${fmt(weights[0])} kg` : 'el pes de cada sèrie';
    if (sets.some((s,i) => s.rir < targets[i].rir)) return `→ Mantén ${weight} i respecta el RIR objectiu abans d’augmentar les repeticions.`;
    return `→ Mantén ${weight} i intenta fer més repeticions.`;
  }
  function previous(id, compact = false) {
    const last = history(id)[0], known = exercises[id].previous;
    if (last) return `<strong>Última sessió${compact ? '' : ` · ${escape(date(last.date))}`}</strong>${last.sets.map((s,i) => `<span>S${i+1}: ${fmt(s.weight)} kg × ${s.reps}${compact ? '' : ` reps · RIR ${s.rir}`}</span>`).join(compact ? ' · ' : '<br>')}`;
    return known ? `<strong>Referència inicial</strong>${fmt(known[0])} kg × ${known[1]} reps` : '<strong>Un nou punt de partida</strong>Encara no hi ha cap sessió registrada.';
  }
  function heading(title, subtitle, back = 'home') { return `<a class="back" href="#${back}">← Tornar</a><div class="intro"><div><h1>${title}</h1><p>${subtitle}</p></div></div>`; }
  function empty(title, description) { return `<div class="panel empty"><div class="empty-icon">↗</div><h2>${title}</h2><p>${description}</p><a class="primary" href="#home">Anar a les rutines</a></div>`; }
  function home() {
    const all = sorted(), now = new Date(), monday = new Date(now.getFullYear(),now.getMonth(),now.getDate()-((now.getDay()+6)%7));
    const week = all.filter(s => Date.parse(s.date) >= monday.getTime() && Date.parse(s.date) <= now.getTime()).length;
    return `<div class="intro home-intro"><div><h1>El teu moment de força.</h1><p>Registra les sèries i segueix el teu progrés.</p></div><span class="date-pill">${escape(now.toLocaleDateString('ca-ES',{day:'numeric',month:'long'}))}</span></div>
      ${summary ? `<div class="panel summary" role="status"><h2>Entrenament registrat ✓</h2><p>${escape(summary)}</p></div>` : ''}
      ${state.draft ? `<div class="panel resume"><div><strong>Tens un entrenament en curs</strong><p>${escape(workouts.find(w => w.id === state.draft.workoutId).name)} · Continua on ho vas deixar.</p></div><a class="primary" href="#workout/${state.draft.workoutId}">Reprendre →</a></div>` : ''}
      <div class="stats"><div class="stat"><strong>${all.length}</strong><span>Entrenaments totals</span></div><div class="stat"><strong>${week}</strong><span>Aquesta setmana</span></div><div class="stat"><strong>${new Set(all.flatMap(s => s.exercises.map(e => e.id))).size}</strong><span>Exercicis registrats</span></div></div>
      <div class="section-heading"><h2>Tria el teu entrenament</h2><span>4 dies · La teva rutina</span></div><div class="workout-grid">${workouts.map(w => {
        const count = w.exercises.reduce((n,id) => n+exercises[id].targets.length,0);
        return `<a class="workout-card ${w.color}" href="#workout/${w.id}"><div class="card-top"><span class="tag">${w.tag}</span><span class="arrow" aria-hidden="true">↗</span></div><h3>${w.name}</h3><p>${w.subtitle}</p><div class="card-footer"><span>${w.exercises.length} exercicis · ${count} sèries</span></div></a>`;
      }).join('')}</div><p class="footnote">Fet per al teu dia a dia. Les dades es desen en aquest dispositiu.</p>`;
  }
  function field(id, index, key, value, label) {
    const step = key === 'weight' ? '0.01' : '1', max = key === 'weight' ? 10000 : 1000;
    const attrs = `data-exercise="${id}" data-index="${index}" data-key="${key}"`;
    return `<div class="field"><label for="${id}-${index}-${key}">${label}</label><div class="stepper"><button type="button" data-action="step" ${attrs} data-direction="-1" aria-label="Reduir ${label.toLowerCase()}, sèrie ${index+1}">−</button><input id="${id}-${index}-${key}" type="number" inputmode="${key === 'weight' ? 'decimal' : 'numeric'}" min="0" max="${max}" step="${step}" required ${attrs} value="${escape(value)}" aria-label="${escape(exercises[id].name)}, sèrie ${index+1}, ${key === 'reps' ? 'Repeticions' : label}" placeholder="—"><button type="button" data-action="step" ${attrs} data-direction="1" aria-label="Augmentar ${label.toLowerCase()}, sèrie ${index+1}">+</button></div></div>`;
  }
  function rirPicker(id, index, value, target) {
    return `<div class="rir-picker" role="group" aria-label="RIR real, sèrie ${index+1}. Objectiu: ${target}"><span class="rir-label">RIR</span>${[0,1,2,3,4].map(rir => {
      const selected = value !== '' && Math.min(4,Number(value)) === rir;
      return `<label class="rir-option ${target === rir ? 'is-target' : ''}"><input type="radio" name="rir-${id}-${index}" value="${rir}" data-exercise="${id}" data-index="${index}" data-key="rir" required ${selected ? 'checked' : ''} aria-label="RIR ${rir === 4 ? '4 o més' : rir}${target === rir ? ', objectiu' : ''}"><span>${rir === 4 ? '4+' : rir}</span></label>`;
    }).join('')}</div>`;
  }
  function setValid(row) {
    return [...row.querySelectorAll('input')].every(input => input.checkValidity());
  }
  function completedCount() {
    return Object.values(state.draft?.values || {}).flat().filter(set => set.completed).length;
  }
  function updateSet(row, set) {
    row.classList.toggle('is-completed', Boolean(set.completed));
    const button = row.querySelector('[data-action="complete-set"]');
    button.setAttribute('aria-pressed', String(Boolean(set.completed)));
    button.setAttribute('aria-label', `${set.completed ? 'Desmarcar' : 'Completar'} sèrie ${Number(button.dataset.index)+1}`);
    const counter = document.getElementById('completed-count');
    if (counter) counter.textContent = completedCount();
  }
  function setRow(id, index, target) {
    const set = state.draft.values[id][index];
    return `<div class="set ${set.completed ? 'is-completed' : ''}"><div class="set-heading"><div><strong>S${index+1}</strong><span class="target" aria-label="Objectiu: ${target.min}–${target.max} repeticions, RIR ${target.rir}"> · ${target.min}–${target.max} reps · RIR ${target.rir}</span></div><button type="button" class="set-complete" data-action="complete-set" data-exercise="${id}" data-index="${index}" aria-pressed="${Boolean(set.completed)}" aria-label="${set.completed ? 'Desmarcar' : 'Completar'} sèrie ${index+1}"><span aria-hidden="true">✓</span></button></div><div class="set-fields">${field(id,index,'weight',set.weight,'Pes · kg')}${field(id,index,'reps',set.reps,'Reps')}</div>${rirPicker(id,index,set.rir,target.rir)}</div>`;
  }
  document.body.insertAdjacentHTML('beforeend', `  <dialog id="rest-dialog" aria-labelledby="rest-title">
    <h2 id="rest-title">Descans entre sèries</h2>
    <div id="rest-time" role="timer" aria-label="Temps restant">01:30</div>
    <p id="rest-status" role="status"></p>
    <div class="setting">
      <label for="rest-duration">Durada</label>
      <select id="rest-duration">
        <option value="30">30 s</option>
        <option value="60">1 min</option>
        <option value="90" selected>1 min 30 s</option>
        <option value="120">2 min</option>
        <option value="180">3 min</option>
        <option value="300">5 min</option>
      </select>
    </div>
    <div class="button-row">
      <button id="rest-toggle" class="primary" type="button">Iniciar</button>
      <button id="rest-reset" class="secondary" type="button">Reiniciar</button>
      <form method="dialog"><button class="secondary">Tancar</button></form>
    </div>
  </dialog>`);
  const restDialog = document.getElementById('rest-dialog');
  const restDuration = document.getElementById('rest-duration');
  const restToggle = document.getElementById('rest-toggle');
  const restStatus = document.getElementById('rest-status');
  let restRemaining = Number(restDuration.value) * 1000;
  let restDeadline = 0;
  let restInterval;
  let restDraft;

  function updateRest() {
    if (restDeadline) {
      restRemaining = Math.max(0, restDeadline - Date.now());
      if (!restRemaining) {
        restDeadline = 0;
        clearInterval(restInterval);
        restStatus.textContent = 'Descans acabat.';
        if (!restDialog.open) toast('Descans acabat.');
        navigator.vibrate?.(200);
      }
    }
    const seconds = Math.ceil(restRemaining / 1000);
    const time = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
    document.getElementById('rest-time').textContent = time;
    const button = document.getElementById('rest-open');
    if (button) button.textContent = restDeadline || !restRemaining || restRemaining < Number(restDuration.value) * 1000 ? time : 'Descans';
    const label = restDeadline ? 'Pausar' : restRemaining && restRemaining < Number(restDuration.value) * 1000 ? 'Reprendre' : 'Iniciar';
    if (restToggle.textContent !== label) restToggle.textContent = label;
    restDuration.disabled = Boolean(restDeadline);
  }

  function resetRest() {
    restDeadline = 0;
    clearInterval(restInterval);
    restRemaining = Number(restDuration.value) * 1000;
    restStatus.textContent = '';
    updateRest();
  }

  restDuration.addEventListener('change', resetRest);
  document.getElementById('rest-reset').addEventListener('click', resetRest);
  restToggle.addEventListener('click', () => {
    updateRest();
    if (restDeadline) {
      restDeadline = 0;
      clearInterval(restInterval);
    } else {
      if (!restRemaining) restRemaining = Number(restDuration.value) * 1000;
      restStatus.textContent = '';
      restDeadline = Date.now() + restRemaining;
      restInterval = setInterval(updateRest, 250);
    }
    updateRest();
  });
  document.addEventListener('visibilitychange', updateRest);

  function workoutPage(id) {
    const w = workouts.find(w => w.id === id);
    if (!w || !state.draft || state.draft.workoutId !== id) return empty('Rutina no disponible','Torna a l’inici per seleccionar una rutina.');
    const count = w.exercises.reduce((n,id) => n+exercises[id].targets.length,0);
    return `<div class="workout-form">${heading(w.name,state.draft.day ? date(parseDay(state.draft.day)) + ' · ' + w.subtitle : w.subtitle,state.draft.day ? 'day/' + state.draft.day : 'home')}<div class="workout-top"><p>RIR: repeticions que encara podries fer.<br><span class="target-key">●</span> Objectiu · Tria el RIR per completar la sèrie.</p><button class="secondary" data-action="discard">Descartar</button></div><form id="workout-form" novalidate>${w.exercises.map((id,i) => {
      const e = exercises[id];
      return `<article data-exercise-card="${id}" class="exercise-card ${e.optional ? 'optional' : ''}"><header><span class="exercise-index">${String(i+1).padStart(2,'0')}</span><h2><a href="#exercise/${id}">${e.name} ↗</a></h2>${e.optional ? '<span class="pending">Pendent de substituir</span>' : ''}</header>${e.note ? `<p class="exercise-note">${e.note}</p>` : ''}${e.optional ? '<p>No cal completar-lo per desar l’entrenament.</p>' : `<button type="button" class="secondary" data-action="skip-exercise" data-exercise="${id}">Avui no el faig</button><div class="previous">${previous(id,true)}</div>${e.targets.map((target,index) => setRow(id,index,target)).join('')}<p class="recommendation">${escape(recommendation(id))}</p>`}</article>`;
    }).join('')}<p class="workout-end">Pots deixar en blanc els exercicis que avui no facis. Si en comences un, completa totes les seves sèries o prem «Avui no el faig».</p></form><div class="workout-bar" role="region" aria-label="Entrenament en curs"><strong>${w.name}</strong><span class="workout-counter" role="status" aria-live="polite"><span id="completed-count">${completedCount()}</span>/${count} sèries</span><button class="primary" type="submit" form="workout-form" aria-label="Finalitzar entrenament">Finalitzar <span aria-hidden="true">✓</span></button></div></div>`;
  }
  function calendarPage(month) {
    const today = dayKey(new Date());
    const first = parseDay(`${month}-01`) || parseDay(`${today.slice(0,7)}-01`);
    const monthKey = dayKey(first).slice(0,7);
    const shiftMonth = offset => {
      const target = new Date(first);
      target.setMonth(target.getMonth() + offset);
      return dayKey(target).slice(0,7);
    };
    const days = new Map();
    for (const session of sorted()) {
      const key = sessionDay(session);
      if (!key.startsWith(monthKey)) continue;
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(workouts.find(w => w.id === session.workoutId).name);
    }
    const last = new Date(first);
    last.setMonth(last.getMonth()+1, 0);
    const padding = '<span aria-hidden="true"></span>'.repeat((first.getDay()+6)%7);
    const cells = Array.from({length:last.getDate()}, (_, index) => {
      const key = `${monthKey}-${String(index+1).padStart(2,'0')}`;
      const names = days.get(key) || [];
      return `<a class="calendar-day ${names.length ? 'has-workout' : ''}" href="#day/${key}" ${key === today ? 'aria-current="date"' : ''} aria-label="${escape(date(parseDay(key)))}${names.length ? ', '+names.join(', ') : ''}"><strong>${index+1}</strong>${names.slice(0,2).map(name => `<small>${name}</small>`).join('')}${names.length > 2 ? `<small>+${names.length-2}</small>` : ''}</a>`;
    }).join('');
    const label = first.toLocaleDateString('ca-ES', {month:'long',year:'numeric'});
    return `<div class="intro"><h1>Calendari</h1></div><section class="panel calendar"><header class="calendar-header"><a class="secondary" href="#calendar/${shiftMonth(-1)}" aria-label="Mes anterior">←</a><h2>${escape(label)}</h2><a class="secondary" href="#calendar/${shiftMonth(1)}" aria-label="Mes següent">→</a></header><div class="calendar-grid">${['Dl','Dt','Dc','Dj','Dv','Ds','Dg'].map(label => `<span class="calendar-weekday">${label}</span>`).join('')}${padding}${cells}</div></section>`;
  }
  function dayPage(key) {
    const day = parseDay(key);
    if (!day) return calendarPage();
    const sessions = sorted().filter(session => sessionDay(session) === key);
    const entries = sessions.map(session => `<a class="list-row" href="#session/${session.id}/${key}"><div><strong>${workouts.find(w => w.id === session.workoutId).name}</strong><small>${exerciseCount(session)} · ${totalSets(session)} sèries</small></div><span class="arrow">↗</span></a>`).join('');
    const routines = workouts.map(w => {
      const resume = state.draft?.workoutId === w.id && state.draft.day === key;
      return `<a class="list-row" href="#workout/${w.id}/${key}"><div><strong>${w.name}</strong><small>${resume ? 'Reprendre l’entrenament' : w.subtitle}</small></div><span class="arrow">↗</span></a>`;
    }).join('');
    return heading(escape(date(day)), sessions.length ? '' : 'Cap entrenament registrat.', `calendar/${key.slice(0,7)}`) + (entries ? `<section class="panel"><h2>Entrenaments del dia</h2>${entries}</section>` : '') + `<section class="panel"><h2>Registrar un entrenament</h2>${routines}</section>`;
  }
  function historyPage() { return heading('Historial','Cada sessió és un pas endavant.') + (state.sessions.length ? `<div class="panel">${sorted().map(s => `<a class="list-row" href="#session/${s.id}"><div><strong>${workouts.find(w => w.id === s.workoutId).name}</strong><small>${escape(sessionLabel(s))} · ${exerciseCount(s)} · ${totalSets(s)} sèries</small></div><span class="arrow">↗</span></a>`).join('')}</div>` : empty('La teva història comença aquí','Quan acabis un entrenament, el trobaràs en aquest espai.')); }
  function sessionPage(id, day) {
    const session = state.sessions.find(s => s.id === id);
    if (!session) return heading('Sessió no trobada','Potser s’ha eliminat.','history');
    return heading(workouts.find(w => w.id === session.workoutId).name,escape(sessionLabel(session)),(parseDay(day) ? 'day/' + day : 'history')) + `<p>${exerciseCount(session)}</p>` + workouts.find(w => w.id === session.workoutId).exercises.filter(eid => !exercises[eid].optional && !session.exercises.some(e => e.id === eid)).map(eid => `<div class="panel"><h3>${exercises[eid].name}</h3><p>No fet aquest dia</p></div>`).join('') + session.exercises.map(e => `<div class="panel"><h3><a href="#exercise/${e.id}">${exercises[e.id].name} ↗</a></h3><div class="history-sets">${e.sets.map((s,i) => `<span>S${i+1} · ${fmt(s.weight)} kg × ${s.reps} reps · RIR ${s.rir}<br><small>Objectiu: ${exercises[e.id].targets[i].min}–${exercises[e.id].targets[i].max} reps · RIR ${exercises[e.id].targets[i].rir}</small></span>`).join('')}</div></div>`).join('') + `<button class="danger" data-action="delete" data-id="${session.id}">Eliminar entrenament</button>`;
  }
  function progressPage() { return heading('Progrés','Petites millores. Resultats que es veuen.') + '<input class="search" id="exercise-search" type="search" placeholder="Cerca un exercici…" aria-label="Cerca un exercici"><div class="panel" id="exercise-list">' + Object.values(exercises).filter(e => !e.optional).map(e => `<a class="list-row" data-name="${escape(e.name.toLocaleLowerCase('ca'))}" href="#exercise/${e.id}"><div><strong>${e.name}</strong><small>${history(e.id).length} sessions registrades</small></div><span class="arrow">↗</span></a>`).join('') + '<p id="no-results" class="muted" hidden>Cap exercici coincideix amb la cerca.</p></div>'; }
  function chart(entries, key, label) {
    const values = entries.map(e => Math.max(...e.sets.map(s => s[key]))), max = Math.max(1,...values);
    const x = i => values.length === 1 ? 180 : 40+i/(values.length-1)*280, y = v => 135-v/max*105;
    return `<div class="panel chart-panel"><h3>${label}</h3><div class="chart-label"><i></i> Màxim de cada sessió</div><svg class="chart" viewBox="0 0 350 178" role="img" aria-label="${label}: ${values.map(fmt).join(', ')}"><path d="M40 25V135H325" stroke="#e1e5dd" fill="none"/><path d="M40 82H325M40 30H325" stroke="#edf0e8" fill="none"/><text x="3" y="34">${fmt(max)}</text><text x="20" y="138">0</text><polyline points="${values.map((v,i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#708b48" stroke-width="2.5"/>${values.map((v,i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#708b48"><title>${escape(date(entries[i].date))}: ${fmt(v)}</title></circle>`).join('')}<text x="40" y="163">${escape(new Date(entries[0].date).toLocaleDateString('ca-ES',{day:'numeric',month:'short'}))}</text>${entries.length > 1 ? `<text x="325" y="163" text-anchor="end">${escape(new Date(entries.at(-1).date).toLocaleDateString('ca-ES',{day:'numeric',month:'short'}))}</text>` : ''}</svg></div>`;
  }
  function exercisePage(id) {
    const e = exercises[id]; if (!e) return heading('Exercici no trobat','','progress');
    const entries = history(id), graphEntries = entries.slice(0,12).reverse();
    return heading(e.name,'El teu recorregut, sèrie a sèrie.',state.draft ? `workout/${state.draft.workoutId}` : 'progress') + `<div class="panel"><div class="previous">${previous(id)}</div><p class="recommendation">${escape(recommendation(id))}</p></div>` + (entries.length ? `<div class="stats"><div class="stat"><strong>${fmt(Math.max(...entries.flatMap(e => e.sets.map(s => s.weight))))}</strong><span>Rècord de pes · kg</span></div><div class="stat"><strong>${Math.max(...entries.flatMap(e => e.sets.map(s => s.reps)))}</strong><span>Màxim de repeticions</span></div><div class="stat"><strong>${entries.length}</strong><span>Sessions</span></div></div><div class="chart-grid">${chart(graphEntries,'weight','Evolució del pes · kg')}${chart(graphEntries,'reps','Evolució de les repeticions')}</div><p class="footnote">Gràfics de les últimes 12 sessions. Consulta cada sèrie per comparar pes i repeticions.</p><h2>Sessions anteriors</h2><div class="panel">${entries.map(entry => `<a class="list-row" href="#session/${entry.sessionId}"><div><strong>${escape(date(entry.date))}</strong><small>${entry.sets.map((s,i) => `S${i+1}: ${fmt(s.weight)} kg × ${s.reps} · RIR ${s.rir}`).join('<br>')}</small></div><span>↗</span></a>`).join('')}</div>` : empty('Encara no hi ha dades','Completa un entrenament per començar a veure la teva evolució.'));
  }
  function settingsPage() { return heading('Configuració / Dades','Les teves dades, sempre a les teves mans.') + `<div class="panel"><h2>Al teu ritme</h2><p>Tria quant augmenta o disminueix el pes amb els botons + i −. També pots escriure qualsevol pes decimal.</p><div class="setting"><label for="weight-step">Increment de pes</label><select id="weight-step">${[.25,.5,1,1.25,2.5,5].map(n => `<option value="${n}" ${state.settings.weightStep === n ? 'selected' : ''}>${fmt(n)} kg</option>`).join('')}</select></div></div><div class="panel"><h2>Còpia de seguretat</h2><p>Els entrenaments es desen només en aquest navegador. Exporta una còpia periòdicament i abans de canviar de mòbil o esborrar les dades del navegador.</p><div class="button-row"><button class="primary" data-action="export">Exportar dades ↓</button><button class="secondary" data-action="import">Importar dades ↑</button></div><input id="import-file" type="file" accept="application/json,.json" hidden><p style="margin-top:18px;margin-bottom:0">${state.sessions.length} entrenaments desats · Inclou configuració i entrenament en curs.</p></div><div class="panel"><h2>Sempre a mà</h2><p>Afegeix aquesta pàgina a la pantalla d’inici des del menú del navegador. Després de la primera visita en línia, l’aplicació es prepara per funcionar sense connexió.</p><p>Les dades no se sincronitzen entre dispositius. Per traslladar-les, exporta i importa la còpia JSON.</p></div>`; }
  function render(next) {
    route = next;
    const [page,id,day] = next.split('/');
    const content = ({home,history:historyPage,progress:progressPage,settings:settingsPage})[page];
    app.innerHTML = (storageWarning ? `<div class="notice" role="alert">${escape(storageWarning)} <a href="#settings">Obrir Configuració →</a></div>` : '') + (content ? content() : page === 'calendar' ? calendarPage(id) : page === 'day' ? dayPage(id) : page === 'workout' ? workoutPage(id) : page === 'session' ? sessionPage(id,day) : page === 'exercise' ? exercisePage(id) : home());
    const logging = Boolean(document.getElementById('workout-form'));
    if (restDraft !== state.draft?.started) {
      restDraft = state.draft?.started;
      resetRest();
    }
    if (logging) {
      const restButton = document.createElement('button');
      restButton.id = 'rest-open';
      restButton.type = 'button';
      restButton.className = 'secondary';
      restButton.setAttribute('aria-label', 'Obrir el temporitzador de descans');
      restButton.addEventListener('click', () => {
        updateRest();
        restDialog.showModal();
      });
      app.querySelector('.workout-bar .primary').before(restButton);
      updateRest();
    }
    if (page === 'exercise' && Object.hasOwn(illustrationQueries, id)) {
      const link = document.createElement('a');
      link.className = 'secondary exercise-reference';
      link.href = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(illustrationQueries[id] + ' exercise illustration')}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Veure il·lustracions a Pinterest ↗';
      app.querySelector('.intro').after(link);
    }
    document.body.classList.toggle('is-logging', logging);
    document.getElementById('navigation').hidden = logging;
    const active = page === 'day' || (page === 'session' && parseDay(day)) ? 'calendar' : page === 'session' ? 'history' : page === 'exercise' ? 'progress' : page === 'workout' ? 'home' : page;
    document.getElementById('navigation').innerHTML = [['home','Entrenar'],['calendar','Calendari'],['history','Historial'],['progress','Progrés'],['settings','Configuració']].map(([key,label]) => `<a href="#${key}" class="${key === active ? 'active' : ''}" ${key === active ? 'aria-current="page"' : ''}>${icon(key)}${label}</a>`).join('');
    document.title = `${page === 'workout' ? workouts.find(w => w.id === id)?.name || 'Entrenar' : ({home:'Entrena al teu ritme',history:'Historial',calendar:'Calendari',day:'Entrenaments del dia',progress:'Progrés',settings:'Configuració',exercise:'Progrés de l’exercici',session:'Entrenament'})[page] || 'Inici'} · Gym Tracker`;
    window.scrollTo(0,0);
  }
  async function navigate(next, initial = false) {
    if (next === route && !initial) return;
    if (route.startsWith('workout/') && state.draft && !next.startsWith('exercise/')) {
      if (!await confirmAction('Deixar l’entrenament en pausa?','L’entrenament encara no s’ha finalitzat. El podràs reprendre des de l’inici.','Deixar en pausa')) { window.history.replaceState(null,'',`#${route}`); return; }
    }
    if (next.startsWith('workout/')) {
      const [,id,day] = next.split('/'), w = workouts.find(w => w.id === id);
      if (day && !parseDay(day)) { window.history.replaceState(null,'','#calendar'); render('calendar'); return; }
      if (w && (state.draft?.workoutId !== id || (day && (state.draft.day || dayKey(new Date(state.draft.started))) !== day))) {
        if (state.draft && !await confirmAction('Començar un altre entrenament?','Se substituirà l’esborrany en curs. Els entrenaments finalitzats es conservaran.','Començar')) { window.history.replaceState(null,'',`#${route || 'home'}`); return; }
        const draft = { workoutId:id, started:new Date().toISOString(), values:{} };
        if (day) draft.day = day;
        for (const eid of w.exercises.filter(eid => !exercises[eid].optional)) {

          draft.values[eid] = exercises[eid].targets.map((t,i) => ({weight:'',reps:'',rir:'',completed:false}));
        }
        if (!persist({...state,draft})) { window.history.replaceState(null,'',`#${route || 'home'}`); if (!route) render('home'); return; }
      }
      if (state.draft?.workoutId === id && day && !state.draft.day && !persist({...state,draft:{...state.draft,day}})) {
        window.history.replaceState(null,'',`#${route || 'home'}`);
        if (!route) render('home');
        return;
      }
    }
    window.history.replaceState(null,'',`#${next}`); render(next);
  }
  app.addEventListener('input', event => {
    const input = event.target;
    if (input.id === 'exercise-search') {
      const query = input.value.toLocaleLowerCase('ca').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      let count = 0;
      document.querySelectorAll('#exercise-list .list-row').forEach(row => { row.hidden = !row.dataset.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(query); row.style.display = row.hidden ? 'none' : ''; if (!row.hidden) count++; });
      document.getElementById('no-results').hidden = count > 0; return;
    }
    if (input.matches('input[data-key]') && state.draft) {
      const set = state.draft.values[input.dataset.exercise][Number(input.dataset.index)];
      set[input.dataset.key] = input.value;
      set.completed = setValid(input.closest('.set'));
      updateSet(input.closest('.set'),set);
      persist();
    }
  });
  app.addEventListener('submit', event => {
    if (event.target.id !== 'workout-form') return;
    event.preventDefault();
    if (!state.draft) return;
    const w = workouts.find(w => w.id === state.draft.workoutId);
    const included = w.exercises.filter(id => !exercises[id].optional && !blankExercise(state.draft.values[id]));
    if (!included.length) { toast('Completa almenys un exercici per registrar l’entrenament.'); return; }
    for (const id of included) {
      const invalid = [...event.target.querySelectorAll('input[data-exercise]')].find(input => input.dataset.exercise === id && !input.checkValidity());
      if (invalid) { invalid.reportValidity(); toast('Completa totes les sèries de l’exercici o prem «Avui no el faig».'); return; }
    }
    const day = state.draft.day;
    const now = new Date();
    const recordedDay = day && day !== dayKey(now) ? day : undefined;
    const sessionDate = recordedDay ? parseDay(recordedDay) : now;
    const session = { id:globalThis.crypto?.randomUUID?.() || `s-${Date.now()}-${Math.random().toString(36).slice(2)}`, workoutId:w.id, date:sessionDate.toISOString(), ...(recordedDay ? {day:recordedDay} : {}), exercises:included.map(id => ({id,sets:state.draft.values[id].map(set => ({weight:Number(set.weight),reps:Number(set.reps),rir:Number(set.rir)}))})) };
    if (persist({...state,sessions:[...state.sessions,session],draft:null})) { summary = `${w.name} · ${exerciseCount(session)} · ${totalSets(session)} sèries. Bona feina!`; location.hash = day ? 'day/' + day : 'home'; if (day) { toast(summary); summary = ''; } }
  });
  app.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]'); if (!button) return;
    const action = button.dataset.action;
    if (action === 'skip-exercise') {
      const id = button.dataset.exercise;
      const next = structuredClone(state);
      next.draft.values[id] = exercises[id].targets.map(() => ({weight:'',reps:'',rir:'',completed:false}));
      if (persist(next)) {
        const card = button.closest('.exercise-card');
        card.querySelectorAll('input').forEach(input => { if (input.type === 'radio') input.checked = false; else input.value = ''; });
        card.querySelectorAll('.set').forEach((row,i) => updateSet(row,state.draft.values[id][i]));
        toast('Exercici deixat en blanc. Pots tornar-lo a omplir si vols.');
      }
    } else if (action === 'step') {
      const {exercise,index,key,direction} = button.dataset;
      const input = app.querySelector(`input[data-exercise="${exercise}"][data-index="${index}"][data-key="${key}"]`);
      const step = key === 'weight' ? state.settings.weightStep : 1;
      input.value = String(Math.min(Number(input.max),Math.max(0,Math.round(((Number(input.value)||0)+step*Number(direction))*100)/100)));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    } else if (action === 'complete-set') {
      const row = button.closest('.set'), set = state.draft.values[button.dataset.exercise][Number(button.dataset.index)];
      if (!set.completed && !setValid(row)) {
        row.querySelector('input:invalid')?.reportValidity();
        toast('Introdueix el pes, les repeticions i el RIR abans de completar la sèrie.');
        return;
      }
      set.completed = !set.completed;
      updateSet(row,set);
      persist();
    } else if (action === 'discard') {
      const day = state.draft.day;
      if (await confirmAction('Descartar l’entrenament?','S’eliminaran les sèries d’aquest entrenament en curs.','Descartar') && persist({...state,draft:null})) location.hash = day ? 'day/' + day : 'home';
    } else if (action === 'delete') {
      if (await confirmAction('Eliminar aquest entrenament?','S’eliminarà de l’historial i del progrés dels exercicis. Aquesta acció no es pot desfer.','Eliminar') && persist({...state,sessions:state.sessions.filter(s => s.id !== button.dataset.id)})) { summary = ''; location.hash = 'history'; toast('Entrenament eliminat.'); }
    } else if (action === 'export') {
      if (storageBlocked) { toast('Les dades desades no es poden llegir; no s’exportarà una còpia buida.'); return; }
      const blob = new Blob([JSON.stringify(state,null,2)],{type:'application/json'}), url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = `gym-tracker-${new Date().toISOString().slice(0,10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url),1000); toast('Còpia de seguretat exportada.');
    } else if (action === 'import') document.getElementById('import-file').click();
  });
  app.addEventListener('change', async event => {
    if (event.target.id === 'weight-step') { if (!persist({...state,settings:{weightStep:Number(event.target.value)}})) event.target.value = state.settings.weightStep; }
    if (event.target.id === 'import-file') {
      const file = event.target.files[0]; event.target.value = ''; if (!file) return;
      try {
        if (file.size > 20*1024*1024) throw new Error('La còpia supera el límit de 20 MB.');
        const imported = GymStorage.validate(JSON.parse(await file.text()));
        if (await confirmAction('Restaurar la còpia de seguretat?',`La còpia conté ${imported.sessions.length} entrenaments. Se substituiran totes les dades i l’entrenament en curs d’aquest navegador.`,'Restaurar')) {
          if (persist(imported,true)) { summary = ''; render('settings'); toast('Dades restaurades correctament.'); }
        }
      } catch (error) { toast(`No s’ha importat la còpia. ${error instanceof SyntaxError ? 'El fitxer no és un JSON vàlid.' : error.message}`); }
    }
  });
  let navigating = false;
  window.addEventListener('hashchange', async () => { if (navigating) { window.history.replaceState(null,'',`#${route}`); return; } navigating = true; try { await navigate(location.hash.slice(1) || 'home'); } finally { navigating = false; } });
  window.addEventListener('beforeunload', event => { if (state.draft) { event.preventDefault(); event.returnValue = ''; } });
  window.addEventListener('storage', event => { if (event.key === 'gym-tracker-v1' || event.key === null) { storageBlocked = true; storageWarning = 'Les dades han canviat en una altra pestanya. Recarrega aquesta pàgina abans de continuar per evitar sobreescriure-les.'; toast(storageWarning); } });
  navigate(location.hash.slice(1) || 'home',true);
  if ('serviceWorker' in navigator && ['http:','https:'].includes(location.protocol)) navigator.serviceWorker.register('./sw.js').catch(() => toast('El mode sense connexió no està disponible en aquest navegador.'));
})();
