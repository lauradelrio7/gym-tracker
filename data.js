'use strict';
window.GymData = (() => {
  const exercises = {};
  const add = (id, name, targets, previous = null, note = '') => {
    exercises[id] = { id, name, targets: targets.map(([min, max, rir]) => ({ min, max, rir })), previous, note, optional: targets.length === 0 };
    return id;
  };
  const strength = [[8,10,0],[10,12,1]], isolation = [[8,12,1],[12,16,1]], twelve = [[10,12,1],[10,12,1]];
  const workouts = [
    { id: 'pierna1', name: 'Cama 1', subtitle: 'Quàdriceps, glutis i femorals', tag: 'Tren inferior', icon: '01', color: 'green', exercises: [
      add('adductor','Adductors en màquina',isolation,[25,14]),
      add('femoral-assegut','Femoral assegut',[[8,12,1],[12,14,2]],[17.5,12]),
      add('hack','Hack squat',strength,[15,12]),
      add('hip-thrust','Hip thrust en màquina',[[7,10,0],[8,12,1],[12,14,2]],[10,10]),
      add('bulgara-multipower','Búlgara en multipower',strength,[3,10]),
      add('quadriceps','Extensió de quàdriceps',[[8,12,1],[12,14,2]]),
      add('abductor','Abductors en màquina',isolation)
    ]},
    { id: 'empujes', name: 'Empenta', subtitle: 'Pit, espatlles i tríceps', tag: 'Tren superior', icon: '02', color: 'peach', exercises: [
      add('laterals-banc','Elevacions laterals en banc',isolation,[5,12]),
      add('press-pit','Press de pit en màquina',strength,[1.25,8]),
      add('press-inclinat','Press inclinat a 45° en multipower',strength,[0,8],'0 kg correspon a la barra o màquina sense pes afegit.'),
      add('laterals-politja','Elevacions laterals amb politja',isolation,[5,8]),
      add('frances','Press francès amb barra Z',[],null,'Aquest exercici encara no està disponible.'),
      add('triceps-barra','Extensió de tríceps amb barra',twelve,[17.5,12]),
      add('triceps-nuca','Extensió de tríceps rere el cap',[],null,'El pes disponible és massa elevat.')
    ]},
    { id: 'pierna2', name: 'Cama 2', subtitle: 'Femorals, glutis i quàdriceps', tag: 'Tren inferior', icon: '03', color: 'lavender', exercises: [
      'adductor',add('pes-mort','Pes mort amb barra',strength),add('femoral-tombat','Femoral estirat',twelve),
      add('premsa','Premsa a 45°',strength),add('quadriceps-unilateral','Extensió de quàdriceps unilateral',twelve),
      add('bulgares','Búlgares amb manuelles',strength),'abductor'
    ]},
    { id: 'traccions', name: 'Tracció', subtitle: 'Esquena, bíceps i deltoides', tag: 'Tren superior', icon: '04', color: 'blue', exercises: [
      add('jalon','Tracció al pit amb agafada ampla en pronació',strength),add('remo','Rem',strength),
      add('remo-unilateral','Rem unilateral en màquina amb agafada neutra',strength),add('pullover','Pullover amb politja i barra recta',strength),
      add('curl','Curl de bíceps unilateral',twelve),add('biceps-politja','Bíceps amb politja baixa',twelve),
      add('face-pull','Face pull',[[12,15,2],[12,15,1]])
    ]}
  ];
  return { exercises, workouts };
})();
