// Cartes d'AXIOM. Chaque carte est une grille de cases de 2 m construite par rectangles.
//
// Légende des cases :
//   #  mur plein          .  sol                 A B C  zone de pose du site
//   O  grande caisse      o  petite caisse        =  plateforme surélevée (1,6 m)
//   1 2 3  marches (0,4 / 0,8 / 1,2 m)            ~  barrière de la phase d'achat
//   a  zone d'apparition attaque                  d  zone d'apparition défense
//   P Q  entrée de téléporteur → p q  sortie correspondante
//
// Les coordonnées (x, z) ci-dessous sont des cases : x vers l'est, z vers le sud.
// La défense apparaît au nord (z petit), l'attaque au sud.

function grid(W, H) {
  const rows = Array.from({ length: H }, () => Array(W).fill('#'));
  return {
    W, H, rows,
    fill(x0, z0, x1, z1, ch) {
      for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
          if (x > 0 && z > 0 && x < W - 1 && z < H - 1) rows[z][x] = ch;
    },
    set(x, z, ch) { this.fill(x, z, x, z, ch); },
    done() { return rows.map(r => r.join('')); },
  };
}

// ---------------------------------------------------------------------------
// KASBAH — deux sites, un patio central et deux téléporteurs à sens unique.
function buildKasbah() {
  const g = grid(56, 48);
  // Apparition défense et sorties (barrières pendant l'achat)
  g.fill(22, 1, 33, 5, 'd');
  g.fill(16, 2, 21, 4, '.'); g.fill(21, 2, 21, 4, '~');
  g.fill(34, 2, 39, 4, '.'); g.fill(34, 2, 34, 4, '~');
  // Sortie milieu coudée : aucune ligne de vue directe entre les deux apparitions.
  g.fill(26, 6, 29, 8, '.'); g.fill(26, 6, 29, 6, '~');
  g.fill(22, 8, 25, 11, '.');

  // Site A
  g.fill(2, 2, 15, 14, '.');
  g.fill(4, 4, 12, 10, 'A');
  g.fill(7, 6, 8, 7, 'O');
  g.set(10, 4, 'O'); g.set(4, 9, 'o'); g.set(11, 9, 'o'); g.set(2, 6, 'O');
  g.fill(13, 5, 15, 8, '=');           // Tour A
  g.set(14, 9, '3'); g.set(14, 10, '2'); g.set(14, 11, '1');
  g.set(15, 9, '3'); g.set(15, 10, '2'); g.set(15, 11, '1');
  g.set(13, 9, 'o');

  // Site B
  g.fill(40, 2, 53, 14, '.');
  g.fill(43, 4, 51, 10, 'B');
  g.fill(46, 6, 47, 7, 'O');
  g.set(45, 4, 'O'); g.set(44, 9, 'o'); g.set(51, 5, 'o'); g.set(53, 8, 'O');
  g.fill(40, 5, 42, 8, '=');           // Tour B
  g.set(40, 9, '3'); g.set(40, 10, '2'); g.set(40, 11, '1');
  g.set(41, 9, '3'); g.set(41, 10, '2'); g.set(41, 11, '1');
  g.set(42, 9, 'o');

  // Patio (milieu) et passages vers les sites
  g.fill(22, 12, 33, 20, '.');
  g.fill(16, 12, 21, 14, '.');
  g.fill(34, 12, 39, 14, '.');
  g.fill(26, 16, 29, 17, 'O');          // fontaine centrale
  g.set(23, 14, 'o'); g.set(32, 19, 'o'); g.set(29, 13, 'o'); g.set(19, 13, 'o'); g.set(36, 14, 'o');

  // Bazar : long couloir du patio vers l'apparition attaque
  g.fill(25, 21, 30, 39, '.');
  g.set(26, 24, 'o'); g.set(29, 28, 'o'); g.fill(27, 31, 28, 32, 'O');
  g.set(25, 35, 'o'); g.set(30, 36, 'o');
  g.fill(25, 40, 30, 40, '~');

  // Apparition attaque et sorties
  g.fill(21, 41, 34, 46, 'a');
  g.fill(15, 42, 20, 44, '.'); g.fill(20, 42, 20, 44, '~');
  g.fill(35, 42, 40, 44, '.'); g.fill(35, 42, 35, 44, '~');

  // Hall A, allée A et l'alcôve de sortie du téléporteur venant de B
  g.fill(2, 32, 14, 45, '.');
  g.fill(6, 37, 7, 38, 'O'); g.set(11, 34, 'o'); g.set(4, 43, 'o');
  g.fill(3, 15, 7, 31, '.');
  g.set(7, 25, 'o'); g.set(3, 20, 'O');
  g.fill(8, 17, 10, 20, '.'); g.set(9, 18, 'q');
  // Maison du téléporteur côté A (mène vers B)
  g.fill(15, 32, 19, 37, '.'); g.set(18, 34, 'P');

  // Hall B, allée B et l'alcôve de sortie du téléporteur venant de A
  g.fill(41, 32, 53, 45, '.');
  g.fill(47, 37, 48, 38, 'O'); g.set(44, 34, 'o'); g.set(51, 43, 'o');
  g.fill(48, 15, 52, 31, '.');
  g.set(48, 25, 'o'); g.set(52, 20, 'O');
  g.fill(45, 17, 47, 20, '.'); g.set(46, 18, 'p');
  // Maison du téléporteur côté B (mène vers A)
  g.fill(36, 32, 40, 37, '.'); g.set(37, 34, 'Q');

  // Ruelle (bazar ↔ allée A) et Jardin (bazar ↔ allée B)
  g.fill(8, 27, 24, 28, '.'); g.set(16, 27, 'o');
  g.fill(31, 27, 47, 28, '.'); g.set(39, 28, 'o');

  return g.done();
}

// ---------------------------------------------------------------------------
// TRIADE — trois sites, une grande cour transversale qui relie tout.
function buildTriade() {
  const g = grid(64, 48);
  g.fill(27, 1, 36, 5, 'd');
  g.fill(17, 2, 26, 4, '.'); g.fill(26, 2, 26, 4, '~');
  g.fill(37, 2, 46, 4, '.'); g.fill(37, 2, 37, 4, '~');
  // Sortie vers B coudée : aucune ligne de vue directe entre les deux apparitions.
  g.fill(30, 6, 33, 8, '.'); g.fill(30, 6, 33, 6, '~');
  g.fill(34, 8, 37, 11, '.');

  // Site A
  g.fill(2, 2, 16, 15, '.');
  g.fill(4, 5, 12, 12, 'A');
  g.fill(7, 8, 8, 9, 'O');
  g.set(11, 6, 'o'); g.set(5, 11, 'o'); g.set(3, 3, 'O');
  g.fill(14, 6, 16, 9, '=');
  g.set(15, 10, '3'); g.set(15, 11, '2'); g.set(15, 12, '1');
  g.set(16, 10, '3'); g.set(16, 11, '2'); g.set(16, 12, '1');
  g.set(14, 10, 'o');

  // Site B (central)
  g.fill(25, 12, 38, 21, '.');
  g.fill(28, 14, 35, 19, 'B');
  g.fill(31, 16, 32, 17, 'O');
  g.set(28, 18, 'o'); g.set(35, 14, 'o'); g.set(26, 13, 'O'); g.set(37, 20, 'o');

  // Site C
  g.fill(47, 2, 61, 15, '.');
  g.fill(51, 5, 59, 12, 'C');
  g.fill(55, 8, 56, 9, 'O');
  g.set(52, 6, 'o'); g.set(58, 11, 'o'); g.set(60, 3, 'O');
  g.fill(47, 6, 49, 9, '=');
  g.set(47, 10, '3'); g.set(47, 11, '2'); g.set(47, 12, '1');
  g.set(48, 10, '3'); g.set(48, 11, '2'); g.set(48, 12, '1');
  g.set(49, 10, 'o');

  // Long A + Hall A
  g.fill(3, 16, 7, 31, '.');
  g.set(5, 22, 'o'); g.set(3, 27, 'O');
  g.fill(2, 32, 15, 45, '.');
  g.fill(7, 37, 8, 38, 'O'); g.set(12, 34, 'o'); g.set(4, 43, 'o');

  // Cour A (cour transversale → site A)
  g.fill(11, 16, 16, 24, '.');
  g.set(13, 19, 'o');
  // Passage A ↔ B
  g.fill(17, 17, 24, 18, '.'); g.set(21, 17, 'o');

  // Couloir B (attaque → site B)
  g.fill(29, 22, 34, 39, '.');
  g.set(30, 30, 'o'); g.set(33, 34, 'o');
  g.fill(29, 40, 34, 40, '~');

  // Grande cour transversale
  g.fill(11, 25, 52, 27, '.');
  g.set(20, 26, 'o'); g.set(43, 25, 'o'); g.fill(24, 27, 25, 27, 'O'); g.fill(38, 25, 39, 25, 'O');

  // Garage C + passage B ↔ C
  g.fill(47, 16, 52, 24, '.');
  g.set(50, 19, 'o');
  g.fill(39, 17, 46, 18, '.'); g.set(42, 18, 'o');

  // Long C + Hall C
  g.fill(56, 16, 60, 31, '.');
  g.set(58, 22, 'o'); g.set(60, 27, 'O');
  g.fill(48, 32, 61, 45, '.');
  g.fill(54, 37, 55, 38, 'O'); g.set(51, 34, 'o'); g.set(59, 43, 'o');

  // Apparition attaque
  g.fill(26, 41, 37, 46, 'a');
  g.fill(16, 42, 25, 44, '.'); g.fill(25, 42, 25, 44, '~');
  g.fill(38, 42, 47, 44, '.'); g.fill(38, 42, 38, 44, '~');

  return g.done();
}

// ---------------------------------------------------------------------------
// Données tactiques pour les bots (en cases).
//   approaches : routes d'attaque — stage = point de regroupement, entry = entrée du site,
//                smokes = fumées à poser pour couvrir l'entrée.
//   holds      : positions de défense (pos) et l'angle surveillé (look).
//   postPlant  : positions tenues par l'attaque après la pose.
export const MAPS = {
  kasbah: {
    id: 'kasbah',
    name: 'Kasbah',
    tagline: 'Deux sites · deux téléporteurs à sens unique',
    desc: 'Une forteresse de grès où les téléporteurs permettent de basculer d\'un site à l\'autre en un instant.',
    rows: buildKasbah(),
    theme: {
      sky: ['#f6c17b', '#8fb8d8'], fog: '#e9c9a0', fogDensity: 0.0065,
      wall: '#d9b48a', wallDark: '#b98d62', floor: '#c9a678', floor2: '#bf9a6b', site: '#d7b688',
      crate: '#8a5a32', crateBig: '#4f6f7a', accent: '#ffb347', sun: '#fff1d6', sunDir: [0.55, 1, 0.35],
      style: 'sand',
    },
    teleporters: [
      { from: 'P', to: 'p', yaw: Math.PI / 2 },   // côté A → alcôve allée B
      { from: 'Q', to: 'q', yaw: -Math.PI / 2 },  // côté B → alcôve allée A
    ],
    sites: {
      A: {
        approaches: [
          { name: 'Allée A', stage: [5, 21], entry: [5, 13], smokes: [[13, 6], [17, 3]] },
          { name: 'Passage A', stage: [23, 13], entry: [15, 13], smokes: [[17, 3], [4, 4]] },
        ],
        holds: [
          { pos: [14, 6], look: [5, 15] },
          { pos: [11, 3], look: [16, 13] },
          { pos: [3, 3], look: [5, 15] },
          { pos: [9, 12], look: [17, 13] },
        ],
        postPlant: [[3, 4], [14, 7], [6, 14], [12, 12], [16, 3]],
        retakeFrom: [17, 3],
      },
      B: {
        approaches: [
          { name: 'Allée B', stage: [50, 21], entry: [50, 13], smokes: [[41, 6], [38, 3]] },
          { name: 'Passage B', stage: [32, 13], entry: [40, 13], smokes: [[38, 3], [52, 4]] },
        ],
        holds: [
          { pos: [41, 6], look: [50, 15] },
          { pos: [44, 3], look: [39, 13] },
          { pos: [52, 3], look: [50, 15] },
          { pos: [46, 12], look: [38, 13] },
        ],
        postPlant: [[52, 4], [41, 7], [49, 14], [43, 12], [39, 3]],
        retakeFrom: [38, 3],
      },
    },
    midHolds: [
      { pos: [27, 13], look: [27, 24] },
      { pos: [23, 18], look: [27, 24] },
    ],
    labels: [
      ['Site A', 8, 8], ['Site B', 47, 8], ['Tour A', 14, 6], ['Tour B', 41, 6],
      ['Couloir A', 18, 3], ['Couloir B', 37, 3], ['Patio', 28, 16], ['Passage A', 18, 13],
      ['Passage B', 37, 13], ['Bazar', 27, 30], ['Ruelle', 14, 28], ['Jardin', 40, 27],
      ['Hall A', 8, 40], ['Hall B', 47, 40], ['Allée A', 5, 24], ['Allée B', 50, 24],
      ['Téléporteur', 17, 35], ['Téléporteur', 38, 35], ['Défense', 27, 3], ['Attaque', 27, 44],
    ],
  },
  triade: {
    id: 'triade',
    name: 'Triade',
    tagline: 'Trois sites · une cour qui relie tout',
    desc: 'Un ancien monastère d\'ardoise. Trois sites à défendre, et une cour centrale où tout se joue.',
    rows: buildTriade(),
    theme: {
      sky: ['#c9d8e6', '#5d7f9e'], fog: '#b7c6d1', fogDensity: 0.006,
      wall: '#8e9aa3', wallDark: '#6c7883', floor: '#a4a597', floor2: '#979989', site: '#b3b39f',
      crate: '#6b4a2f', crateBig: '#3e5e57', accent: '#5fe0c4', sun: '#f4f7ff', sunDir: [-0.45, 1, 0.4],
      style: 'slate',
    },
    teleporters: [],
    sites: {
      A: {
        approaches: [
          { name: 'Long A', stage: [5, 20], entry: [5, 14], smokes: [[15, 7], [16, 3]] },
          { name: 'Cour A', stage: [13, 21], entry: [13, 14], smokes: [[16, 3], [3, 5]] },
        ],
        holds: [
          { pos: [15, 7], look: [5, 16] },
          { pos: [10, 3], look: [13, 16] },
          { pos: [2, 6], look: [5, 16] },
        ],
        postPlant: [[3, 4], [15, 8], [9, 14], [14, 3]],
        retakeFrom: [18, 3],
      },
      B: {
        approaches: [
          { name: 'Couloir B', stage: [31, 25], entry: [31, 21], smokes: [[35, 12], [26, 17]] },
          { name: 'Passage A-B', stage: [19, 17], entry: [25, 17], smokes: [[35, 12], [37, 18]] },
        ],
        holds: [
          { pos: [27, 15], look: [31, 23] },
          { pos: [36, 13], look: [24, 17] },
          { pos: [34, 20], look: [38, 18] },
        ],
        postPlant: [[26, 20], [37, 13], [30, 12], [36, 21]],
        retakeFrom: [35, 10],
      },
      C: {
        approaches: [
          { name: 'Long C', stage: [58, 20], entry: [58, 14], smokes: [[48, 7], [46, 3]] },
          { name: 'Garage C', stage: [50, 21], entry: [50, 14], smokes: [[46, 3], [60, 6]] },
        ],
        holds: [
          { pos: [48, 7], look: [58, 16] },
          { pos: [53, 3], look: [50, 16] },
          { pos: [61, 6], look: [58, 16] },
        ],
        postPlant: [[60, 4], [48, 8], [54, 14], [49, 3]],
        retakeFrom: [45, 3],
      },
    },
    midHolds: [
      { pos: [31, 21], look: [31, 30] },
    ],
    labels: [
      ['Site A', 8, 9], ['Site B', 31, 15], ['Site C', 55, 9], ['Tour A', 15, 7], ['Balcon C', 48, 7],
      ['Long A', 5, 24], ['Cour A', 13, 20], ['Passage', 20, 17], ['Couloir B', 31, 31], ['Cour', 21, 26],
      ['Cour', 43, 26], ['Garage C', 49, 21], ['Passage', 42, 17], ['Long C', 58, 24], ['Hall A', 8, 40],
      ['Hall C', 54, 40], ['Défense', 31, 3], ['Attaque', 31, 44],
    ],
  },
};

export const MAP_ORDER = ['kasbah', 'triade'];
