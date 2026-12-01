'use strict';
window.GymStorage = (() => {
  const KEY = 'gym-tracker-v1';
  const blank = () => ({ version: 1, sessions: [], draft: null, settings: { weightStep: 1.25 } });
  const number = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
  const dayKey = date => [String(date.getFullYear()).padStart(4,'0'), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
  function parseDay(key) {
    if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    const day = new Date(`${key}T12:00:00`);
    return dayKey(day) === key ? day : null;
  }
  function validate(data) {
    if (!data || data.version !== 1 || !Array.isArray(data.sessions) || data.sessions.length > 20000) throw new Error('Format de còpia no compatible.');
    if (!data.settings || ![0.25,0.5,1,1.25,2.5,5].includes(data.settings.weightStep)) throw new Error('Configuració no vàlida.');
    const ids = new Set();
    for (const session of data.sessions) {
      const workout = GymData.workouts.find(w => w.id === session.workoutId);
      if (!workout || typeof session.id !== 'string' || !/^[\w-]{1,100}$/.test(session.id) || ids.has(session.id) || typeof session.date !== 'string' || !Number.isFinite(Date.parse(session.date)) || !Array.isArray(session.exercises)) throw new Error('Entrenament no vàlid.');
      if (session.day !== undefined && !parseDay(session.day)) throw new Error('Data de l’entrenament no vàlida.');
      ids.add(session.id);
      const required = workout.exercises.filter(id => !GymData.exercises[id].optional);
      if (!session.exercises.length || session.exercises.length > required.length || new Set(session.exercises.map(e => e.id)).size !== session.exercises.length) throw new Error('Exercicis no vàlids.');
      for (const entry of session.exercises) {
        if (!required.includes(entry.id) || !Array.isArray(entry.sets) || entry.sets.length !== GymData.exercises[entry.id].targets.length) throw new Error('Sèries no vàlides.');
        for (const set of entry.sets) {
          if (!number(set.weight,10000) || !number(set.reps,1000) || !Number.isInteger(set.reps) || !number(set.rir,100) || !Number.isInteger(set.rir)) throw new Error('Valors de sèrie no vàlids.');
        }
      }
    }
    if (data.draft !== null) {
      const draft = data.draft;
      const workout = draft && GymData.workouts.find(w => w.id === draft.workoutId);
      if (!workout || !draft.values || typeof draft.values !== 'object' || !Number.isFinite(Date.parse(draft.started))) throw new Error('Esborrany no vàlid.');
      if (draft.day !== undefined && !parseDay(draft.day)) throw new Error('Data de l’esborrany no vàlida.');
      for (const id of workout.exercises.filter(id => !GymData.exercises[id].optional)) {
        const sets = draft.values[id];
        if (!Array.isArray(sets) || sets.length !== GymData.exercises[id].targets.length) throw new Error('Esborrany incomplet.');
        for (const set of sets) {
          // Older drafts have no completion flag; keep them compatible with schema 1.
          if (set.completed !== undefined && typeof set.completed !== 'boolean') throw new Error('Estat de sèrie no vàlid.');
          for (const key of ['weight','reps','rir']) {
            const value = set[key];
            if (typeof value !== 'string' || value.length > 20 || (value !== '' && (!/^\d*(\.\d*)?$/.test(value) || !Number.isFinite(Number(value))))) throw new Error('Esborrany no vàlid.');
          }
        }
      }
    }
    return data;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); return { data: raw ? validate(JSON.parse(raw)) : blank(), error: null }; }
    catch (error) { return { data: blank(), error: 'No s’han pogut llegir les dades. No les sobreescriurem. Recupera una còpia des de Configuració.' }; }
  }
  function save(data) { validate(data); localStorage.setItem(KEY, JSON.stringify(data)); }
  return { load, save, validate, blank, dayKey, parseDay };
})();
