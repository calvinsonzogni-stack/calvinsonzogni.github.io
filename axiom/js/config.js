// AXIOM — données de jeu : constantes, armes, agents, rangs, économie, difficultés.
// Tout ce qui est « réglage » vit ici, pour que l'équilibrage se fasse sans toucher à la logique.

export const VERSION = '1.0.0';

export const TICK = 1 / 60;          // pas de simulation fixe
export const SNAP_RATE = 20;         // instantanés réseau par seconde
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 0.36,
  height: 1.8,
  crouchHeight: 1.3,
  eye: 1.62,
  crouchEye: 1.12,
  runSpeed: 6.75,
  walkSpeed: 3.8,
  crouchSpeed: 2.9,
  accel: 60,
  airAccel: 12,
  friction: 14,
  gravity: 20,
  jumpVel: 6.0,
  stepHeight: 0.45,
  maxHp: 100,
};

export const TIMES = {
  buy: 25,
  buyFirst: 30,
  round: 100,
  spike: 45,
  plant: 4,
  defuse: 7,
  halfDefuse: 3.5,
  roundEnd: 6,
  halftime: 9,
  matchEndDelay: 6,
};

export const ECONOMY = {
  start: 800,
  overtime: 5000,
  max: 9000,
  kill: 200,
  win: 3000,
  loss: [1900, 2400, 2900],
  plant: 300,
};

export const FORMATS = {
  standard: { id: 'standard', name: 'Standard', winTarget: 13, half: 12, desc: 'Premier à 13 manches, changement de camp à 12.' },
  rapide: { id: 'rapide', name: 'Rapide', winTarget: 5, half: 4, desc: 'Premier à 5 manches, changement de camp à 4.' },
};

// ---------------------------------------------------------------------------
// Armes. Les dégâts sont donnés par tranche de distance : [distance mini, tête, corps, jambes].
// spread : imprécision de base (radians) ; moveSpread : ajoutée à pleine vitesse ;
// bloom : ajoutée par balle tirée en rafale ; kick : recul vertical (radians) par balle.
export const WEAPONS = {
  knife: {
    id: 'knife', name: 'Lame', cat: 'melee', slot: 'melee', cost: 0,
    melee: true, range: 2.4, dmgFront: 50, dmgBack: 100, fireRate: 2.2, moveMult: 1.0,
  },
  dard: {
    id: 'dard', name: 'Dard', cat: 'Pistolets', slot: 'secondary', cost: 0,
    fireRate: 6.75, auto: false, mag: 12, reserve: 36, reload: 1.75, equip: 0.75,
    dmg: [[0, 78, 26, 22], [30, 66, 22, 18]],
    spread: 0.006, moveSpread: 0.03, airSpread: 0.09, bloom: 0.006, maxBloom: 0.04,
    kick: 0.012, kickYaw: 0.004, recover: 6, pen: 'low', moveMult: 1.0, zoom: 1,
    sound: 'pistol',
  },
  rafale: {
    id: 'rafale', name: 'Rafale', cat: 'Pistolets', slot: 'secondary', cost: 450,
    fireRate: 10, auto: true, mag: 18, reserve: 54, reload: 2.0, equip: 0.75,
    dmg: [[0, 67, 27, 23], [20, 54, 22, 18]],
    spread: 0.012, moveSpread: 0.025, airSpread: 0.09, bloom: 0.008, maxBloom: 0.06,
    kick: 0.009, kickYaw: 0.006, recover: 5, pen: 'low', moveMult: 1.0, zoom: 1,
    sound: 'pistol',
  },
  aiguille: {
    id: 'aiguille', name: 'Aiguille', cat: 'Pistolets', slot: 'secondary', cost: 800,
    fireRate: 4, auto: false, mag: 6, reserve: 24, reload: 2.25, equip: 1.0,
    dmg: [[0, 159, 55, 46], [30, 145, 50, 42]],
    spread: 0.004, moveSpread: 0.05, airSpread: 0.12, bloom: 0.03, maxBloom: 0.06,
    kick: 0.045, kickYaw: 0.008, recover: 3.5, pen: 'high', moveMult: 1.0, zoom: 1.25,
    sound: 'heavyPistol',
  },
  guepe: {
    id: 'guepe', name: 'Guêpe', cat: 'Mitraillettes', slot: 'primary', cost: 950,
    fireRate: 16, auto: true, mag: 30, reserve: 90, reload: 2.25, equip: 0.75,
    dmg: [[0, 66, 27, 22], [15, 54, 22, 18]],
    spread: 0.01, moveSpread: 0.014, airSpread: 0.08, bloom: 0.004, maxBloom: 0.05,
    kick: 0.006, kickYaw: 0.006, recover: 6, pen: 'low', moveMult: 1.0, zoom: 1.15,
    sound: 'smg',
  },
  frelon: {
    id: 'frelon', name: 'Frelon', cat: 'Mitraillettes', slot: 'primary', cost: 1600,
    fireRate: 13.3, auto: true, mag: 30, reserve: 90, reload: 2.25, equip: 0.75,
    dmg: [[0, 78, 26, 22], [20, 66, 22, 18]],
    spread: 0.006, moveSpread: 0.012, airSpread: 0.08, bloom: 0.0035, maxBloom: 0.045,
    kick: 0.006, kickYaw: 0.005, recover: 6, pen: 'medium', moveMult: 1.0, zoom: 1.15,
    sound: 'smg',
  },
  brisant: {
    id: 'brisant', name: 'Brisant', cat: 'Fusils à pompe', slot: 'primary', cost: 1850,
    fireRate: 1.1, auto: false, mag: 5, reserve: 15, reload: 2.5, equip: 1.0, pellets: 12,
    dmg: [[0, 34, 17, 14], [9, 20, 10, 8], [15, 9, 5, 4]],
    spread: 0.055, moveSpread: 0.0, airSpread: 0.02, bloom: 0, maxBloom: 0,
    kick: 0.05, kickYaw: 0.01, recover: 3, pen: 'low', moveMult: 0.98, zoom: 1,
    sound: 'shotgun',
  },
  volee: {
    id: 'volee', name: 'Volée', cat: 'Fusils', slot: 'primary', cost: 2050,
    fireRate: 9.5, auto: true, mag: 24, reserve: 72, reload: 2.5, equip: 1.0,
    dmg: [[0, 116, 35, 30]],
    spread: 0.0035, moveSpread: 0.05, airSpread: 0.12, bloom: 0.007, maxBloom: 0.05,
    kick: 0.011, kickYaw: 0.006, recover: 5, pen: 'medium', moveMult: 0.95, zoom: 1.25,
    sound: 'rifle',
  },
  garde: {
    id: 'garde', name: 'Garde', cat: 'Fusils', slot: 'primary', cost: 2250,
    fireRate: 5.25, auto: false, mag: 12, reserve: 36, reload: 2.5, equip: 1.0,
    dmg: [[0, 195, 65, 49]],
    spread: 0.0015, moveSpread: 0.06, airSpread: 0.14, bloom: 0.012, maxBloom: 0.03,
    kick: 0.02, kickYaw: 0.004, recover: 5, pen: 'high', moveMult: 0.95, zoom: 1.5,
    sound: 'marksman',
  },
  faucon: {
    id: 'faucon', name: 'Faucon', cat: 'Fusils', slot: 'primary', cost: 2900,
    fireRate: 11, auto: true, mag: 30, reserve: 60, reload: 2.5, equip: 1.0,
    dmg: [[0, 156, 39, 33], [15, 140, 35, 29], [30, 124, 31, 26]],
    spread: 0.003, moveSpread: 0.05, airSpread: 0.12, bloom: 0.0045, maxBloom: 0.045,
    kick: 0.0095, kickYaw: 0.006, recover: 6, pen: 'medium', moveMult: 0.95, zoom: 1.25,
    sound: 'rifleSilenced',
  },
  lance: {
    id: 'lance', name: 'Lance', cat: 'Fusils', slot: 'primary', cost: 2900,
    fireRate: 9.75, auto: true, mag: 25, reserve: 50, reload: 2.5, equip: 1.0,
    dmg: [[0, 160, 40, 34]],
    spread: 0.0025, moveSpread: 0.055, airSpread: 0.12, bloom: 0.005, maxBloom: 0.05,
    kick: 0.0115, kickYaw: 0.0065, recover: 6, pen: 'medium', moveMult: 0.95, zoom: 1.25,
    sound: 'rifle',
  },
  pic: {
    id: 'pic', name: 'Pic', cat: 'Fusils de précision', slot: 'primary', cost: 950,
    fireRate: 1.5, auto: false, mag: 5, reserve: 10, reload: 2.5, equip: 1.0, bolt: true,
    dmg: [[0, 202, 101, 85]],
    spread: 0.04, moveSpread: 0.08, airSpread: 0.15, bloom: 0, maxBloom: 0,
    kick: 0.035, kickYaw: 0.004, recover: 3, pen: 'medium', moveMult: 0.95, zoom: 2.5, zoomSpread: 0.0008,
    sound: 'sniper',
  },
  heron: {
    id: 'heron', name: 'Héron', cat: 'Fusils de précision', slot: 'primary', cost: 4700,
    fireRate: 0.6, auto: false, mag: 5, reserve: 10, reload: 3.7, equip: 1.5, bolt: true,
    dmg: [[0, 255, 150, 120]],
    spread: 0.06, moveSpread: 0.1, airSpread: 0.2, bloom: 0, maxBloom: 0,
    kick: 0.06, kickYaw: 0.006, recover: 2, pen: 'high', moveMult: 0.76, zoom: 3.5, zoomSpread: 0.0003,
    sound: 'heavySniper',
  },
  mastodonte: {
    id: 'mastodonte', name: 'Mastodonte', cat: 'Mitrailleuses', slot: 'primary', cost: 3200,
    fireRate: 12, auto: true, mag: 100, reserve: 100, reload: 4.7, equip: 1.25,
    dmg: [[0, 115, 38, 32], [30, 104, 34, 29]],
    spread: 0.008, moveSpread: 0.04, airSpread: 0.12, bloom: 0.0025, maxBloom: 0.05,
    kick: 0.007, kickYaw: 0.008, recover: 4, pen: 'high', moveMult: 0.85, zoom: 1.25,
    sound: 'lmg',
  },
};

export const SHOP_ORDER = [
  ['Pistolets', ['dard', 'rafale', 'aiguille']],
  ['Mitraillettes', ['guepe', 'frelon']],
  ['Fusils à pompe', ['brisant']],
  ['Fusils', ['volee', 'garde', 'faucon', 'lance']],
  ['Précision', ['pic', 'heron']],
  ['Lourdes', ['mastodonte']],
];

export const ARMOR = {
  light: { id: 'light', name: 'Bouclier léger', value: 25, cost: 400 },
  heavy: { id: 'heavy', name: 'Bouclier lourd', value: 50, cost: 1000 },
};

// ---------------------------------------------------------------------------
// Compétences. Chaque type est implémenté une seule fois dans la simulation ;
// les agents les combinent avec leurs propres réglages.
//  smoke   : sphère qui bloque la vue          flash : aveugle ceux qui la regardent
//  molly   : zone de feu                         slow  : zone qui ralentit
//  reveal  : impulsion qui révèle les ennemis    dash  : élan rapide
//  blink   : téléportation courte                heal  : soin progressif
//  wall    : mur d'énergie solide                trap  : fil piège (révèle + ralentit)
//  stim    : zone de cadence/vitesse alliée
//  Ultimes : ult_storm, ult_reveal, ult_overdrive, ult_renewal, ult_veil
export const ABILITY_TYPES = {
  smoke: { throwable: true, speed: 16, fuse: 1.2, radius: 4.2, duration: 15 },
  flash: { throwable: true, speed: 22, fuse: 0.55, duration: 2.2 },
  molly: { throwable: true, speed: 15, fuse: 1.4, radius: 3.6, duration: 7, dps: 45 },
  slow: { throwable: true, speed: 15, fuse: 1.2, radius: 4.5, duration: 7, factor: 0.5 },
  reveal: { throwable: true, speed: 24, fuse: 1.0, radius: 22, duration: 2.5 },
  dash: { self: true, power: 17 },
  blink: { self: true, range: 9 },
  heal: { self: true, amount: 60, duration: 3 },
  wall: { placed: true, length: 9, height: 4, duration: 14, hp: 600 },
  trap: { placed: true, duration: 90, length: 5, revealTime: 4, slowTime: 3 },
  stim: { throwable: true, speed: 14, fuse: 1.0, radius: 5, duration: 10 },
  ult_storm: { throwable: true, speed: 20, fuse: 1.2, radius: 6, duration: 7, dps: 80 },
  ult_reveal: { global: true, pulses: 3, interval: 2.2, duration: 2.0 },
  ult_overdrive: { self: true, duration: 12 },
  ult_renewal: { global: true, amount: 100 },
  ult_veil: { throwable: true, speed: 18, fuse: 1.0, radius: 6.5, duration: 20 },
};

export const ROLES = {
  duelist: { name: 'Duelliste', color: '#ff5d73', desc: 'Ouvre les sites et cherche le premier duel.' },
  initiator: { name: 'Initiateur', color: '#ffb547', desc: 'Révèle et désoriente pour préparer l\'entrée.' },
  controller: { name: 'Contrôleur', color: '#8f7bff', desc: 'Coupe les lignes de vue avec des fumées.' },
  sentinel: { name: 'Sentinelle', color: '#3fd7a8', desc: 'Verrouille un site et protège les flancs.' },
};

// Agents originaux d'AXIOM.
export const AGENTS = {
  kael: {
    id: 'kael', name: 'Kael', role: 'duelist', color: '#ff6a3d', bio: 'Pilote d\'essai qui transforme l\'élan en arme.',
    abilities: {
      C: { name: 'Brasier', type: 'molly', cost: 200, max: 1, desc: 'Lance une charge incendiaire qui embrase le sol.' },
      Q: { name: 'Éclat', type: 'flash', cost: 250, max: 2, desc: 'Grenade aveuglante qui éclate après un court délai.' },
      E: { name: 'Élan', type: 'dash', cost: 0, max: 1, free: 1, desc: 'Propulsion instantanée dans la direction du mouvement.' },
      X: { name: 'Surcharge', type: 'ult_overdrive', ult: 7, desc: 'Vitesse, cadence et soin complet à chaque élimination pendant 12 s.' },
    },
  },
  nyra: {
    id: 'nyra', name: 'Nyra', role: 'duelist', color: '#d65cff', bio: 'Contrebandière qui plie l\'espace sur quelques mètres.',
    abilities: {
      C: { name: 'Givre', type: 'slow', cost: 200, max: 2, desc: 'Zone glacée qui ralentit tous ceux qui la traversent.' },
      Q: { name: 'Saut', type: 'blink', cost: 250, max: 1, desc: 'Téléportation courte vers l\'avant.' },
      E: { name: 'Régénération', type: 'heal', cost: 0, max: 1, free: 1, desc: 'Récupère 60 PV en 3 secondes.' },
      X: { name: 'Tempête', type: 'ult_storm', ult: 8, desc: 'Déchaîne un orage dévastateur sur une large zone.' },
    },
  },
  orin: {
    id: 'orin', name: 'Orin', role: 'initiator', color: '#ffc24a', bio: 'Pisteur qui entend les pas avant qu\'ils ne soient faits.',
    abilities: {
      C: { name: 'Fil d\'alerte', type: 'trap', cost: 200, max: 1, desc: 'Fil invisible qui révèle et ralentit l\'ennemi qui le franchit.' },
      Q: { name: 'Éclair', type: 'flash', cost: 250, max: 2, desc: 'Charge aveuglante lancée par-dessus les murs.' },
      E: { name: 'Écho', type: 'reveal', cost: 0, max: 1, free: 1, desc: 'Impulsion sonar qui révèle les ennemis en ligne de vue.' },
      X: { name: 'Œil du chasseur', type: 'ult_reveal', ult: 8, desc: 'Révèle tous les ennemis trois fois de suite.' },
    },
  },
  tala: {
    id: 'tala', name: 'Tala', role: 'initiator', color: '#58d36b', bio: 'Botaniste de combat, ses semences mordent.',
    abilities: {
      C: { name: 'Ronces', type: 'slow', cost: 200, max: 1, desc: 'Champ de ronces qui entrave les déplacements.' },
      Q: { name: 'Spore', type: 'molly', cost: 250, max: 1, desc: 'Nuage corrosif qui ronge les points de vie.' },
      E: { name: 'Pollen', type: 'reveal', cost: 0, max: 1, free: 1, desc: 'Graine qui révèle les ennemis proches.' },
      X: { name: 'Floraison', type: 'ult_storm', ult: 7, desc: 'Une floraison toxique massive qui interdit une zone.' },
    },
  },
  miren: {
    id: 'miren', name: 'Miren', role: 'controller', color: '#7c8cff', bio: 'Ancienne météorologue qui façonne le brouillard.',
    abilities: {
      C: { name: 'Braise', type: 'molly', cost: 200, max: 1, desc: 'Incendiaire pour déloger un ennemi retranché.' },
      Q: { name: 'Bourrasque', type: 'slow', cost: 150, max: 2, desc: 'Vent contraire qui ralentit une zone.' },
      E: { name: 'Voile', type: 'smoke', cost: 100, max: 3, free: 2, desc: 'Fumée épaisse qui coupe toute ligne de vue.' },
      X: { name: 'Grand voile', type: 'ult_veil', ult: 7, desc: 'Un immense rideau de brume persistant.' },
    },
  },
  silas: {
    id: 'silas', name: 'Silas', role: 'controller', color: '#4fb6ff', bio: 'Ingénieur en confinement, il découpe la carte.',
    abilities: {
      C: { name: 'Rempart', type: 'wall', cost: 300, max: 1, desc: 'Mur d\'énergie solide et destructible.' },
      Q: { name: 'Stroboscope', type: 'flash', cost: 200, max: 1, desc: 'Flash court à rebond.' },
      E: { name: 'Écran', type: 'smoke', cost: 100, max: 2, free: 2, desc: 'Fumée d\'écran tactique.' },
      X: { name: 'Orage ionique', type: 'ult_storm', ult: 8, desc: 'Champ électrique létal sur une zone.' },
    },
  },
  brenna: {
    id: 'brenna', name: 'Brenna', role: 'sentinel', color: '#3fe0b0', bio: 'Médecin de terrain, elle ne laisse personne derrière.',
    abilities: {
      C: { name: 'Barrière', type: 'wall', cost: 300, max: 1, desc: 'Mur de cristal qui bloque un passage.' },
      Q: { name: 'Adrénaline', type: 'stim', cost: 200, max: 1, desc: 'Zone qui augmente la cadence de tir des alliés.' },
      E: { name: 'Suture', type: 'heal', cost: 0, max: 1, free: 1, desc: 'Soigne 60 PV en 3 secondes.' },
      X: { name: 'Renouveau', type: 'ult_renewal', ult: 7, desc: 'Soigne entièrement l\'équipe et recharge les boucliers légers.' },
    },
  },
  doran: {
    id: 'doran', name: 'Doran', role: 'sentinel', color: '#c9a36b', bio: 'Garde-frontière méthodique, ses pièges ne dorment jamais.',
    abilities: {
      C: { name: 'Herse', type: 'wall', cost: 300, max: 1, desc: 'Mur blindé pour fermer une entrée.' },
      Q: { name: 'Fil de garde', type: 'trap', cost: 150, max: 2, desc: 'Fil piège qui ralentit et révèle.' },
      E: { name: 'Sonde', type: 'reveal', cost: 0, max: 1, free: 1, desc: 'Sonde qui révèle les ennemis en vue.' },
      X: { name: 'Vigile', type: 'ult_reveal', ult: 7, desc: 'Scanne toute la carte trois fois.' },
    },
  },
};

export const AGENT_ORDER = ['kael', 'nyra', 'orin', 'tala', 'miren', 'silas', 'brenna', 'doran'];

// ---------------------------------------------------------------------------
// Difficulté des bots. Tout est mesuré pour rester juste : les bots utilisent les mêmes
// armes, la même dispersion et les mêmes lignes de vue que le joueur.
export const DIFFICULTIES = [
  {
    id: 0, name: 'Facile', color: '#6fd08c', desc: 'Réactions lentes, visée approximative.',
    reaction: [0.62, 0.95], turnSpeed: 3.2, aimError: 0.11, errorDecay: 1.2, headChance: 0.08,
    stopToShoot: 0.25, fov: 1.6, hearing: 14, sprayControl: 0.15, utility: 0.35, burstMax: 6,
    trade: 0.2, strafe: 0.1, rrWin: 10, rrLoss: 24,
  },
  {
    id: 1, name: 'Normal', color: '#5ab6ff', desc: 'Des adversaires corrects qui punissent les erreurs.',
    reaction: [0.4, 0.58], turnSpeed: 5.2, aimError: 0.065, errorDecay: 2.0, headChance: 0.22,
    stopToShoot: 0.6, fov: 1.85, hearing: 22, sprayControl: 0.4, utility: 0.6, burstMax: 5,
    trade: 0.45, strafe: 0.35, rrWin: 18, rrLoss: 18,
  },
  {
    id: 2, name: 'Difficile', color: '#ffb547', desc: 'Bonne visée, utilitaires et rotations coordonnées.',
    reaction: [0.27, 0.38], turnSpeed: 7.5, aimError: 0.038, errorDecay: 3.2, headChance: 0.42,
    stopToShoot: 0.85, fov: 2.0, hearing: 30, sprayControl: 0.65, utility: 0.85, burstMax: 4,
    trade: 0.7, strafe: 0.6, rrWin: 24, rrLoss: 14,
  },
  {
    id: 3, name: 'Expert', color: '#ff5d73', desc: 'Réflexes de haut niveau. Chaque angle est une épreuve.',
    reaction: [0.17, 0.25], turnSpeed: 11, aimError: 0.02, errorDecay: 4.8, headChance: 0.62,
    stopToShoot: 1.0, fov: 2.1, hearing: 38, sprayControl: 0.85, utility: 1.0, burstMax: 4,
    trade: 0.9, strafe: 0.8, rrWin: 30, rrLoss: 10,
  },
];

// ---------------------------------------------------------------------------
// Rangs (100 RR par palier).
export const RANK_TIERS = [
  { name: 'Fer', color: '#8a8f98' },
  { name: 'Bronze', color: '#c0834f' },
  { name: 'Argent', color: '#c9d2dc' },
  { name: 'Or', color: '#f2c94c' },
  { name: 'Platine', color: '#4fd1c5' },
  { name: 'Diamant', color: '#b18cff' },
  { name: 'Maître', color: '#ff7a59' },
];
export const TOP_RANK = { name: 'Légende', color: '#ffe27a' };

export function rankInfo(totalRR) {
  const level = Math.max(0, Math.floor(totalRR / 100));
  const maxLevel = RANK_TIERS.length * 3;
  if (level >= maxLevel) {
    return { name: TOP_RANK.name, division: '', label: TOP_RANK.name, color: TOP_RANK.color, rr: totalRR - maxLevel * 100, level: maxLevel, top: true };
  }
  const tier = RANK_TIERS[Math.floor(level / 3)];
  const division = (level % 3) + 1;
  return { name: tier.name, division, label: `${tier.name} ${division}`, color: tier.color, rr: totalRR - level * 100, level, top: false };
}

export const BOT_NAMES = [
  'Vortex', 'Mirage', 'Nox', 'Pyra', 'Zephyr', 'Onyx', 'Lynx', 'Spectre', 'Rook', 'Talon',
  'Echo', 'Wraith', 'Cinder', 'Halo', 'Jinx', 'Kestrel', 'Rift', 'Sable', 'Vega', 'Quill',
];
