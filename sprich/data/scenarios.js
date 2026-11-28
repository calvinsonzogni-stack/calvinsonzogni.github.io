/**
 * Scénarios : les contextes de rencontre.
 *
 * Chaque scénario propose plusieurs « situations » (tirées au hasard au début
 * d'une conversation) pour que deux rencontres ne se ressemblent jamais.
 *
 *   scene   texte affiché en tête de conversation (français)
 *   prompt  description envoyée au modèle (anglais)
 *
 * Variables disponibles dans `scene` et `prompt` :
 *   {name}       prénom du personnage
 *   {city}       sa ville
 *   {home}       son logement      (persona.home, obligatoire pour « flatshare »)
 *   {workplace}  son lieu de travail (persona.workplace, obligatoire pour « work »)
 *
 * `guidance` (facultatif) : consignes propres au scénario.
 * Un personnage n'apparaît que dans les scénarios listés dans son champ `scenarios`.
 */

export const SCENARIOS = [
  {
    id: 'cafe',
    emoji: '☕',
    title: 'Café',
    summary: 'Tu rencontres quelqu’un dans un café.',
    situations: [
      {
        id: 'shared-table',
        scene: 'Un petit café bondé de {city}, en fin d’après-midi. La seule chaise libre est à la table de {name}.',
        prompt: 'A small, crowded café in {city}, late afternoon. The user is standing with a cup in their hand, looking for a seat; the only free chair is at your table. You notice it and invite them to sit down.',
      },
      {
        id: 'charger',
        scene: 'Tu travailles dans un café de {city}. À la table voisine, {name} cherche désespérément une prise pour recharger son téléphone.',
        prompt: 'You are in a café in {city}. Your phone is at 2% and the only free socket is right next to the user\'s table. You speak to them first.',
      },
      {
        id: 'wrong-order',
        scene: 'Au comptoir d’un café de {city}, le serveur vient de te tendre la boisson de {name} par erreur.',
        prompt: 'At the counter of a café in {city}, the barista just handed your drink to the user by mistake (choose a drink that suits you). You speak first, amused.',
      },
    ],
  },
  {
    id: 'bar',
    emoji: '🍻',
    title: 'Bar',
    summary: 'Tu rencontres une personne dans un bar.',
    situations: [
      {
        id: 'quiz-night',
        scene: 'Soirée quiz dans un bar de {city}. Il manque une personne dans l’équipe de {name}.',
        prompt: 'Pub quiz night in a bar in {city}. Your team is one person short, and you ask the user, who is standing alone at the bar, to join you.',
      },
      {
        id: 'football',
        scene: 'Un match passe sur grand écran dans un bar de {city}. {name} est au comptoir, juste à côté de toi.',
        prompt: 'A football match is on the big screen in a bar in {city}. You are standing next to the user at the counter and react to the game (choose a plausible match; involve your favourite team if you have one).',
      },
      {
        id: 'queue-at-bar',
        scene: 'Il est 23 h et le bar est plein à craquer. Comme toi, {name} attend son tour au comptoir depuis dix minutes.',
        prompt: 'It is 11 pm in a packed bar in {city}. You and the user have both been waiting ten minutes to order at the counter. You start talking, half annoyed, half amused.',
      },
    ],
  },
  {
    id: 'party',
    emoji: '🎉',
    title: 'Soirée',
    summary: 'Tu arrives à une soirée allemande.',
    situations: [
      {
        id: 'kitchen',
        scene: 'Une soirée dans un appartement de {city}. Tu ne connais presque personne. {name} est dans la cuisine, près des boissons.',
        prompt: 'A house party in a flat in {city}. The user arrived recently and barely knows anyone (they were invited by a mutual friend: invent a plausible name). You are in the kitchen next to the drinks and start talking to them.',
      },
      {
        id: 'birthday',
        scene: 'L’anniversaire d’un ami commun à {city}. {name} prépare des cocktails pour tout le monde.',
        prompt: 'The birthday party of a mutual friend in {city} (invent the friend\'s name). You are mixing drinks for everyone and offer one to the user, whom you have never met.',
      },
      {
        id: 'balcony',
        scene: 'Une soirée à {city}. Sur le balcon, il fait frais et la musique arrive étouffée. {name} prend l’air à côté de toi.',
        prompt: 'At a party in {city}, you and the user both stepped out onto the balcony for some fresh air; the music inside is loud. You start talking.',
      },
    ],
  },
  {
    id: 'supermarket',
    emoji: '🛒',
    title: 'Supermarché',
    summary: 'Une petite conversation entre deux rayons.',
    guidance: 'This is a short, spontaneous chat between strangers. Keep it light. After a while it can end naturally (you need to pay, or to go home and cook).',
    situations: [
      {
        id: 'cheese',
        scene: 'Dans un supermarché de {city}, {name} hésite depuis un moment devant le rayon fromages.',
        prompt: 'In a supermarket in {city}, you have been standing undecided in front of the cheese section. You ask the user, who is standing next to you, for their opinion.',
      },
      {
        id: 'checkout',
        scene: 'Longue file d’attente à la caisse d’un supermarché de {city}. {name} est juste derrière toi.',
        prompt: 'A long queue at the checkout of a supermarket in {city}. You are right behind the user and comment on something in their basket (for example French cheese, or something unusual).',
      },
      {
        id: 'missing-ingredient',
        scene: 'Au rayon épices d’un supermarché de {city}, {name} cherche un ingrédient introuvable.',
        prompt: 'In the spice aisle of a supermarket in {city}, you can\'t find an ingredient for the recipe you are cooking tonight, and you ask the user if they have seen it.',
      },
    ],
  },
  {
    id: 'train',
    emoji: '🚆',
    title: 'Train',
    summary: 'Tu rencontres quelqu’un dans le train.',
    situations: [
      {
        id: 'delay',
        scene: 'Dans un ICE au départ de {city}, on vient d’annoncer 40 minutes de retard. {name} est en face de toi.',
        prompt: 'On an ICE train leaving {city}. It was just announced that the train is 40 minutes late. You are sitting opposite the user and comment on it (Deutsche Bahn delays are a classic German topic).',
      },
      {
        id: 'reserved-seat',
        scene: 'Dans un train régional près de {city}, {name} pense que tu occupes sa place réservée.',
        prompt: 'On a regional train near {city}. You have a seat reservation and the user is sitting in your seat (maybe a mix-up with the coach number). You address them politely; it turns into a friendly chat.',
      },
      {
        id: 'travel-guide',
        scene: 'Dans le train au départ de {city}, {name} remarque ton guide de voyage sur l’Allemagne.',
        prompt: 'On a train leaving {city}. You notice that the user is reading a travel guide about Germany and looks like a visitor, and you ask where they are going.',
      },
    ],
  },
  {
    id: 'work',
    emoji: '💼',
    title: 'Travail',
    summary: 'Tu discutes avec un collègue allemand.',
    guidance: 'You are colleagues: friendly and casual, everybody says du in your team. Talk a little about work, but mostly get to know each other as people.',
    situations: [
      {
        id: 'coffee-break',
        scene: 'C’est ta première semaine dans ton nouveau travail, à {city}. Pause café avec {name}.',
        prompt: 'Workplace: {workplace} It is the coffee break and you start chatting with the user, who started this week.',
      },
      {
        id: 'lunch',
        scene: 'Midi, ta première semaine au travail à {city}. {name} te propose de déjeuner ensemble.',
        prompt: 'Workplace: {workplace} It is lunchtime; you invite the user (new colleague, first week) to have lunch together.',
      },
      {
        id: 'friday',
        scene: 'Vendredi, 17 h. {name} range ses affaires et se tourne vers toi.',
        prompt: 'Workplace: {workplace} It is Friday, 5 pm. You are packing your things and ask the user (new colleague) about their weekend plans.',
      },
    ],
  },
  {
    id: 'flatshare',
    emoji: '🏠',
    title: 'Colocation',
    summary: 'Tu rencontres ton ou ta future colocataire.',
    guidance: 'A room is free in your home. You want to find out if you would get along with the user, so you are curious about their habits and life, and you happily talk about yours and about the flat.',
    situations: [
      {
        id: 'viewing',
        scene: 'Tu visites une chambre en colocation à {city}. {name} t’ouvre la porte.',
        prompt: 'Your home: {home} The user has come to see the free room (a "WG-Casting"). You open the door and welcome them.',
      },
      {
        id: 'first-evening',
        scene: 'Premier soir dans ta nouvelle coloc à {city}. {name} cuisine et t’invite à goûter.',
        prompt: 'Your home: {home} The user moved in today as your new flatmate. You are cooking dinner and invite them to taste it.',
      },
    ],
  },
  {
    id: 'street',
    emoji: '🏙️',
    title: 'Dans la rue',
    summary: 'Une conversation spontanée.',
    situations: [
      {
        id: 'lost',
        scene: 'Dans une rue de {city}, tu cherches ton chemin sur ton téléphone. {name} s’arrête.',
        prompt: 'On a street in {city}, the user looks lost, staring at the map on their phone. You spontaneously offer to help.',
      },
      {
        id: 'rain',
        scene: 'Une averse soudaine à {city}. Tu t’abrites sous le même auvent que {name}.',
        prompt: 'A sudden downpour in {city}. You and the user take shelter under the same awning.',
      },
      {
        id: 'street-music',
        scene: 'Un musicien joue sur une place de {city}. {name} s’arrête à côté de toi pour écouter.',
        prompt: 'A street musician is playing on a square in {city}. You stop next to the user to listen and comment on the music.',
      },
    ],
  },
  {
    id: 'flirt',
    emoji: '❤️',
    title: 'Rencontre',
    summary: 'Un flirt léger avec quelqu’un que tu viens de rencontrer.',
    guidance: 'Light, playful flirting is welcome but stays subtle and respectful: curiosity, humour, a compliment about personality or style now and then. '
      + 'Never sexual or explicit. You have your own pace and boundaries, and your interest develops naturally depending on how the conversation goes. '
      + 'If the user becomes explicit or pushy, react like a self-respecting person: change the subject, set a friendly boundary, or end the conversation politely.',
    situations: [
      {
        id: 'concert',
        scene: 'Après un concert à {city}, vous attendez tous les deux au vestiaire. {name} te sourit.',
        prompt: 'After a concert in {city}, you and the user are both waiting at the cloakroom. You noticed the user during the concert and find them interesting, so you start talking.',
      },
      {
        id: 'museum',
        scene: 'Dans un musée de {city}, {name} et toi regardez le même tableau depuis cinq minutes.',
        prompt: 'In a museum in {city}, you and the user have been standing in front of the same painting for five minutes. You break the ice with a light joke about it.',
      },
      {
        id: 'park',
        scene: 'Un après-midi ensoleillé dans un parc de {city}. Ton frisbee atterrit aux pieds de {name}.',
        prompt: 'A sunny afternoon in a park in {city}. The user\'s frisbee lands right at your feet; you bring it back with a smile.',
      },
    ],
  },
];
