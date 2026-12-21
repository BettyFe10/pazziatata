// Maledizioni per il gioco Maledizione. Testi originali.
// costo: una lettera per ingrediente. P piuma, C candela, S spillo, O osso, E erba.
// dura: 'subito' (si fa adesso, una volta), 'turno' (fino al prossimo turno di chi la subisce),
//       'giro' (finché la bambola non torna a chi l'ha lanciata), 'sempre' (fino a fine partita).
// adult: solo nella serata tra amici.
// Regola d'oro: niente che faccia male, niente da fare in posti pericolosi, niente contatti senza un sì.

export const INGREDIENTI = [
  { k: 'P', nome: 'piuma', plur: 'piume' },
  { k: 'C', nome: 'candela', plur: 'candele' },
  { k: 'S', nome: 'spillo', plur: 'spilli' },
  { k: 'O', nome: 'osso', plur: 'ossa' },
  { k: 'E', nome: 'erba', plur: 'erbe' },
];
// la sesta faccia del dado è il teschio: vale qualsiasi ingrediente
export const JOLLY = 'T';
export const FACCE = ['P', 'C', 'S', 'O', 'E', 'T'];

export const DURATE = {
  subito: 'Adesso, una volta',
  turno: 'Fino al suo prossimo turno',
  giro: 'Finché la bambola non torna a chi l\'ha lanciata',
  sempre: 'Fino a fine partita',
};

export const MALEDIZIONI = [
  // subito: una prova da fare adesso
  { id: 'gallina', t: 'La gallina', d: 'Fai la gallina per dieci secondi, ali comprese.', costo: 'PP', dura: 'subito' },
  { id: 'tg', t: 'Edizione straordinaria', d: 'Annuncia la tua prossima mossa come al telegiornale, con la sigla fatta a voce.', costo: 'CS', dura: 'subito' },
  { id: 'statua', t: 'La statua', d: 'Resta immobile come una statua per venti secondi, qualsiasi cosa ti dicano.', costo: 'OE', dura: 'subito' },
  { id: 'complimento', t: 'Lingua dolce', d: 'Fai un complimento sincero a chi ti ha maledetto. Sincero, eh.', costo: 'PE', dura: 'subito' },
  { id: 'tenore', t: 'Il tenore', d: 'Canta «passami il sale» come un tenore all\'opera, con l\'acuto finale.', costo: 'CC', dura: 'subito' },
  { id: 'trentini', t: 'Lo scioglilingua', d: 'Dì tre volte di fila «trentatré trentini entrarono a Trento» senza sbagliare. Se sbagli, ricominci.', costo: 'SOE', dura: 'subito' },
  { id: 'sfilata', t: 'La sfilata', d: 'Sfila come in passerella fino alla porta e ritorno, con giravolta.', costo: 'PCO', dura: 'subito' },
  { id: 'televendita', t: 'La televendita', d: 'Vendi a tutti l\'oggetto più vicino a te in venti secondi. Prezzo finale compreso.', costo: 'SSE', dura: 'subito' },
  { id: 'nonna', t: 'La nonna al telefono', d: 'Imita tua nonna che ti chiama per sapere se hai mangiato.', costo: 'PO', dura: 'subito' },
  { id: 'mimo-film', t: 'Il trailer', d: 'Racconta l\'ultimo film che hai visto in trenta secondi, con la voce dei trailer.', costo: 'CEO', dura: 'subito' },

  // turno: fino al suo prossimo turno
  { id: 'nosi', t: 'Bocca cucita', d: 'Non puoi dire «sì».', costo: 'SS', dura: 'turno' },
  { id: 'nono', t: 'Sempre d\'accordo', d: 'Non puoi dire «no».', costo: 'OO', dura: 'turno' },
  { id: 'falsetto', t: 'Voce d\'angelo', d: 'Parli solo in falsetto.', costo: 'PPC', dura: 'turno' },
  { id: 'maesta', t: 'Sua Maestà', d: 'Chiami tutti «Maestà».', costo: 'COE', dura: 'turno' },
  { id: 'cuore', t: 'Mano sul cuore', d: 'Prima di parlare ti metti la mano sul cuore.', costo: 'PEE', dura: 'turno' },
  { id: 'accento', t: 'Il turista', d: 'Parli con un accento straniero a tua scelta. Sempre lo stesso.', costo: 'CSO', dura: 'turno' },
  { id: 'terza', t: 'Il campione', d: 'Parli di te solo in terza persona, come i calciatori.', costo: 'PSE', dura: 'turno' },
  { id: 'capito', t: 'Capito?', d: 'Ogni frase che dici la finisci con «capito?».', costo: 'CE', dura: 'turno' },
  { id: 'muto', t: 'Il mimo', d: 'Non puoi parlare: solo gesti e facce.', costo: 'SSOO', dura: 'turno' },
  { id: 'dialetto', t: 'Lingua madre', d: 'Parli solo in napoletano, o nel dialetto che sai.', costo: 'POE', dura: 'turno' },
  { id: 'sussurro', t: 'Il segreto', d: 'Parli solo sussurrando.', costo: 'PCE', dura: 'turno' },
  { id: 'domande', t: 'Il curioso', d: 'Puoi parlare solo facendo domande.', costo: 'CCSO', dura: 'turno' },

  // giro: finché la bambola non torna a chi l'ha lanciata
  { id: 'naso', t: 'Il nasino', d: 'Prima di parlare ti tocchi la punta del naso.', costo: 'PSO', dura: 'giro' },
  { id: 'inchino', t: 'L\'inchino', d: 'Ogni volta che qualcuno ti rivolge la parola, fai un piccolo inchino.', costo: 'CCO', dura: 'giro' },
  { id: 'nomi', t: 'Senza nome', d: 'Non puoi dire il nome di nessuno.', costo: 'SEE', dura: 'giro' },
  { id: 'mano', t: 'L\'altra mano', d: 'Usi il telefono solo con la mano che non usi mai.', costo: 'PCS', dura: 'giro' },
  { id: 'eco', t: 'L\'eco', d: 'Ripeti l\'ultima parola di ogni tua frase. Frase.', costo: 'COEE', dura: 'giro' },
  { id: 'robot', t: 'Il robot', d: 'Parli come un robot, a scatti.', costo: 'PPSO', dura: 'giro' },
  { id: 'scusate', t: 'Le scuse', d: 'Ogni volta che ridi, devi dire «scusate».', costo: 'PSEE', dura: 'giro' },

  // sempre: fino a fine partita
  { id: 'cappello', t: 'Il cappello invisibile', d: 'Prima di parlare ti togli un cappello invisibile.', costo: 'PCSOE', dura: 'sempre' },
  { id: 'gomiti', t: 'Le buone maniere', d: 'Non puoi appoggiare i gomiti sul tavolo.', costo: 'CSOE', dura: 'sempre' },
  { id: 'io', t: 'Niente ego', d: 'Non puoi dire «io».', costo: 'SSCOE', dura: 'sempre' },
  { id: 'applausi', t: 'L\'autostima', d: 'Ogni volta che fai punti, ti applaudi da solo.', costo: 'PPCE', dura: 'sempre' },
  { id: 'bentornato', t: 'Il portiere', d: 'Chi entra o torna nella stanza lo saluti con «Ben tornato, campione».', costo: 'PCOO', dura: 'sempre' },

  // serata tra amici
  { id: 'amore', t: 'Amore mio', d: 'Chiami tutti «amore mio».', costo: 'PPE', dura: 'turno', adult: true },
  { id: 'seduttore', t: 'Voce di velluto', d: 'Parli con voce da seduttore, o da seduttrice.', costo: 'CCE', dura: 'turno', adult: true },
  { id: 'brindisi', t: 'Il brindisi', d: 'Prima di parlare fai un brindisi a chi ti ha maledetto e bevi un sorso. Anche acqua.', costo: 'CSE', dura: 'giro', adult: true },
  { id: 'dichiarazione', t: 'La dichiarazione', d: 'Fai una dichiarazione d\'amore da telenovela alla persona alla tua sinistra.', costo: 'PC', dura: 'subito', adult: true },
  { id: 'figuraccia', t: 'La figuraccia', d: 'Racconta la figuraccia più grossa che hai fatto quest\'anno.', costo: 'SO', dura: 'subito', adult: true },
  { id: 'ballo', t: 'Il ballo', d: 'Dieci secondi di ballo sensuale. Vestiti addosso.', costo: 'PSS', dura: 'subito', adult: true },
  { id: 'sospiro', t: 'Il cuore spezzato', d: 'Ogni volta che senti la parola «amore», sospiri forte.', costo: 'POEE', dura: 'sempre', adult: true },
  { id: 'emoji', t: 'L\'ultima chat', d: 'Dici a tutti l\'ultima emoji che hai mandato e a chi. Solo l\'emoji e il nome.', costo: 'COO', dura: 'subito', adult: true },
];

// Il teschio: quando qualcuno arriva a metà dei punti, il tavolo gli lancia una di queste.
// Durano fino a fine partita e non danno punti a nessuno: servono a frenare chi scappa.
export const TESCHIO = [
  { id: 't-complimenti', t: 'Il teschio invidioso', d: 'Quando qualcun altro fa punti, gli dici «complimenti» a denti stretti.' },
  { id: 't-sbadiglio', t: 'Ossa stanche', d: 'Prima di toccare il telefono, sbadigli.' },
  { id: 't-aldila', t: 'Voce dall\'aldilà', d: 'Ogni tua frase comincia con «Dall\'aldilà...».' },
  { id: 't-mani', t: 'Mani gelate', d: 'Prima di parlare ti strofini le mani come se avessi freddo.' },
  { id: 't-inchino', t: 'Omaggio al teschio', d: 'Quando fai punti, ti inchini al tavolo.' },
];

// Punti per chi lancia: più ingredienti costa, più vale.
export const puntiDi = (m) => (m.costo.length <= 2 ? 1 : m.costo.length <= 4 ? 2 : 3);
