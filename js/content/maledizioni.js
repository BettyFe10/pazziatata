// Carte del gioco Maledizione. Le regole seguono quelle di Vudù (Red Glove); i testi delle carte sono nostri.
// costo: una lettera per ingrediente richiesto. P piuma, C candela, S spillo, O osso, E erba, F fungo;
//        * vuol dire "un ingrediente qualsiasi".
// quando: 'lancio' (prima di lanciare i dadi, a ogni proprio turno), 'passa' (prima di passare la bambola),
//         'sempre' (in ogni momento). Una maledizione resta finché non viene interrotta.
// adult: solo nella serata tra amici.
// Regola d'oro: niente che faccia male, niente da fare in posti pericolosi, niente contatti senza un sì.

export const INGREDIENTI = [
  { k: 'P', nome: 'piuma', plur: 'piume' },
  { k: 'C', nome: 'candela', plur: 'candele' },
  { k: 'S', nome: 'spillo', plur: 'spilli' },
  { k: 'O', nome: 'osso', plur: 'ossa' },
  { k: 'E', nome: 'erba', plur: 'erbe' },
  { k: 'F', nome: 'fungo', plur: 'funghi' },
];
export const FACCE = INGREDIENTI.map((x) => x.k);
// faccia speciale: un dado trasformato dalla Polvere di stelle vale qualsiasi ingrediente
export const JOLLY = 'J';

export const QUANDO = {
  lancio: 'Prima di lanciare i dadi',
  passa: 'Prima di passare la bambola',
  sempre: 'Sempre',
};

export const MALEDIZIONI = [
  // prima di lanciare i dadi, a ogni proprio turno
  { id: 'gallina', t: 'La gallina', d: 'Prima di lanciare i dadi, fai la gallina per tre secondi, ali comprese.', costo: 'PP', quando: 'lancio' },
  { id: 'tg', t: 'Edizione straordinaria', d: 'Prima di lanciare i dadi, annuncia il tuo turno come al telegiornale.', costo: 'C*', quando: 'lancio' },
  { id: 'tenore', t: 'Il tenore', d: 'Prima di lanciare i dadi, canta «tocca a me» come un tenore, con l\'acuto.', costo: 'CC', quando: 'lancio' },
  { id: 'inchinolancio', t: 'Il sipario', d: 'Prima di lanciare i dadi, fai un inchino a tutti come a teatro.', costo: 'OE', quando: 'lancio' },
  { id: 'soffio', t: 'Il casinò', d: 'Prima di lanciare i dadi, soffia sul telefono per portare fortuna.', costo: 'P*', quando: 'lancio' },
  { id: 'trentini', t: 'Lo scioglilingua', d: 'Prima di lanciare i dadi, dì «trentatré trentini entrarono a Trento» senza sbagliare.', costo: 'SOE', quando: 'lancio' },
  { id: 'nonna', t: 'La nonna', d: 'Prima di lanciare i dadi, chiedi a qualcuno se ha mangiato, con la voce di tua nonna.', costo: 'FO', quando: 'lancio' },
  { id: 'complimento', t: 'Lingua dolce', d: 'Prima di lanciare i dadi, fai un complimento a chi ti ha maledetto.', costo: 'PE*', quando: 'lancio' },
  { id: 'rullo', t: 'Rullo di tamburi', d: 'Prima di lanciare i dadi, fai il rullo di tamburi battendo sulle gambe.', costo: 'SF', quando: 'lancio' },

  // prima di passare la bambola
  { id: 'miss', t: 'Miss Italia', d: 'Prima di passare la bambola, saluta come una miss: «grazie, grazie a tutti».', costo: 'PC', quando: 'passa' },
  { id: 'stadio', t: 'Lo speaker', d: 'Prima di passare la bambola, urla il nome di chi tocca dopo come allo stadio.', costo: 'SS', quando: 'passa' },
  { id: 'statua', t: 'La statua', d: 'Prima di passare la bambola, resta immobile per cinque secondi.', costo: 'OF*', quando: 'passa' },
  { id: 'televendita', t: 'La televendita', d: 'Prima di passare la bambola, vendi a tutti l\'oggetto più vicino a te in dieci secondi.', costo: 'SEF', quando: 'passa' },
  { id: 'giravolta', t: 'La giravolta', d: 'Prima di passare la bambola, fai una giravolta.', costo: 'E*', quando: 'passa' },
  { id: 'trailer', t: 'Il trailer', d: 'Prima di passare la bambola, riassumi il tuo turno con la voce dei trailer dei film.', costo: 'CEO*', quando: 'passa' },

  // sempre
  { id: 'nosi', t: 'Bocca cucita', d: 'Non puoi dire «sì».', costo: 'SSF', quando: 'sempre' },
  { id: 'nono', t: 'Sempre d\'accordo', d: 'Non puoi dire «no».', costo: 'OOF', quando: 'sempre' },
  { id: 'falsetto', t: 'Voce d\'angelo', d: 'Parli solo in falsetto.', costo: 'PPCF', quando: 'sempre' },
  { id: 'maesta', t: 'Sua Maestà', d: 'Chiami tutti «Maestà».', costo: 'COE', quando: 'sempre' },
  { id: 'cuore', t: 'Mano sul cuore', d: 'Prima di parlare ti metti la mano sul cuore.', costo: 'PEE', quando: 'sempre' },
  { id: 'accento', t: 'Il turista', d: 'Parli con un accento straniero a tua scelta. Sempre lo stesso.', costo: 'CSO*', quando: 'sempre' },
  { id: 'terza', t: 'Il campione', d: 'Parli di te solo in terza persona, come i calciatori.', costo: 'PSE', quando: 'sempre' },
  { id: 'capito', t: 'Capito?', d: 'Ogni frase che dici la finisci con «capito?».', costo: 'CEF', quando: 'sempre' },
  { id: 'dialetto', t: 'Lingua madre', d: 'Parli solo in napoletano, o nel dialetto che sai.', costo: 'POE*', quando: 'sempre' },
  { id: 'sussurro', t: 'Il segreto', d: 'Parli solo sussurrando.', costo: 'PCEF', quando: 'sempre' },
  { id: 'naso', t: 'Il nasino', d: 'Prima di parlare ti tocchi la punta del naso.', costo: 'PSO', quando: 'sempre' },
  { id: 'inchino', t: 'L\'inchino', d: 'Ogni volta che qualcuno ti rivolge la parola, fai un piccolo inchino.', costo: 'CCO', quando: 'sempre' },
  { id: 'nomi', t: 'Senza nome', d: 'Non puoi dire il nome di nessuno.', costo: 'SEEF', quando: 'sempre' },
  { id: 'mano', t: 'L\'altra mano', d: 'Usi il telefono solo con la mano che non usi mai.', costo: 'PCS', quando: 'sempre' },
  { id: 'eco', t: 'L\'eco', d: 'Ripeti l\'ultima parola di ogni tua frase. Frase.', costo: 'COEE', quando: 'sempre' },
  { id: 'robot', t: 'Il robot', d: 'Parli come un robot, a scatti.', costo: 'PPSO', quando: 'sempre' },
  { id: 'scusate', t: 'Le scuse', d: 'Ogni volta che ridi, devi dire «scusate».', costo: 'PSE*', quando: 'sempre' },
  { id: 'cappello', t: 'Il cappello invisibile', d: 'Prima di parlare ti togli un cappello invisibile.', costo: 'PCSOE', quando: 'sempre' },
  { id: 'gomiti', t: 'Le buone maniere', d: 'Non puoi appoggiare i gomiti sul tavolo.', costo: 'CSF', quando: 'sempre' },
  { id: 'io', t: 'Niente ego', d: 'Non puoi dire «io».', costo: 'SSCOE', quando: 'sempre' },
  { id: 'applausi', t: 'L\'autostima', d: 'Ogni volta che fai punti, ti applaudi da solo.', costo: 'PPC', quando: 'sempre' },
  { id: 'bentornato', t: 'Il portiere', d: 'Chi entra o torna nella stanza lo saluti con «Ben tornato, campione».', costo: 'PCOF', quando: 'sempre' },

  // serata tra amici
  { id: 'amore', t: 'Amore mio', d: 'Chiami tutti «amore mio».', costo: 'PPE', quando: 'sempre', adult: true },
  { id: 'seduttore', t: 'Voce di velluto', d: 'Parli con voce da seduttore, o da seduttrice.', costo: 'CCEF', quando: 'sempre', adult: true },
  { id: 'brindisi', t: 'Il brindisi', d: 'Prima di passare la bambola, brinda a chi ti ha maledetto e bevi un sorso. Anche acqua.', costo: 'CSE', quando: 'passa', adult: true },
  { id: 'dichiarazione', t: 'La telenovela', d: 'Prima di lanciare i dadi, fai una dichiarazione d\'amore da telenovela a chi hai a sinistra.', costo: 'PC*', quando: 'lancio', adult: true },
  { id: 'figuraccia', t: 'La figuraccia', d: 'Prima di passare la bambola, confessa una piccola figuraccia.', costo: 'SO*', quando: 'passa', adult: true },
  { id: 'ballo', t: 'Il ballo', d: 'Prima di lanciare i dadi, tre secondi di ballo sensuale. Vestiti addosso.', costo: 'PSS', quando: 'lancio', adult: true },
  { id: 'sospiro', t: 'Il cuore spezzato', d: 'Ogni volta che senti la parola «amore», sospiri forte.', costo: 'POEE', quando: 'sempre', adult: true },
  { id: 'occhiolino', t: 'L\'occhiolino', d: 'Ogni volta che qualcuno ti guarda negli occhi, gli fai l\'occhiolino.', costo: 'CO*', quando: 'sempre', adult: true },
];

// Maledizioni permanenti: arrivano quando il proprio teschio passa un teschione. Non si tolgono mai.
// Se chi la subisce sgarra e un altro se ne accorge, scatta la penalità:
// 'punto' perde un punto, 'dado' al prossimo turno lancia un dado in meno, 'regalo' chi se ne accorge prende un punto.
export const PERMANENTI = [
  { id: 'p-invidia', t: 'Il teschio invidioso', d: 'Quando un altro fa punti, gli dici «complimenti» a denti stretti.', pena: 'punto' },
  { id: 'p-sbadiglio', t: 'Ossa stanche', d: 'Prima di lanciare i dadi, sbadigli.', pena: 'dado' },
  { id: 'p-aldila', t: 'Voce dall\'aldilà', d: 'Ogni tua frase comincia con «Dall\'aldilà...».', pena: 'regalo' },
  { id: 'p-mani', t: 'Mani gelate', d: 'Prima di parlare ti strofini le mani come se avessi freddo.', pena: 'punto' },
  { id: 'p-omaggio', t: 'Omaggio al teschio', d: 'Quando fai punti, ti inchini al tavolo.', pena: 'dado' },
  { id: 'p-sedia', t: 'La sedia che scotta', d: 'Quando è il tuo turno, giochi in piedi.', pena: 'regalo' },
  { id: 'p-corvo', t: 'Il corvo', d: 'Quando qualcuno lancia una maledizione, fai «cra».', pena: 'punto' },
  { id: 'p-guardiano', t: 'Il guardiano', d: 'Tieni sempre una mano appoggiata sul tavolo, o sulle gambe se non c\'è tavolo.', pena: 'dado' },
  { id: 'p-parola', t: 'Parola maledetta', d: 'Non puoi dire «dado».', pena: 'regalo' },
  { id: 'p-zombie', t: 'Lo zombie', d: 'Ogni volta che ti alzi, cammini con le braccia tese.', pena: 'punto' },
  { id: 'p-nome', t: 'L\'eco del teschio', d: 'Quando qualcuno dice il tuo nome, lo ripeti.', pena: 'dado' },
  { id: 'p-fame', t: 'Fame nera', d: 'Prima di passare la bambola, dici cosa mangeresti adesso.', pena: 'regalo' },
  { id: 'p-occhio', t: 'L\'occhio del teschio', d: 'Quando guardi il telefono, chiudi un occhio.', pena: 'punto' },
];
export const PENA = {
  punto: 'Se sgarri perdi 1 punto.',
  dado: 'Se sgarri, al prossimo turno lanci un dado in meno.',
  regalo: 'Se sgarri, chi se ne accorge prende 1 punto.',
};

// Artefatti: si usano nel proprio turno, dopo aver lanciato i dadi, e poi tornano in fondo al mazzo.
export const ARTEFATTI = [
  { id: 'rilancio', t: 'Dado matto', d: 'Rilancia i dadi che vuoi senza bruciarne nessuno.', n: 3 },
  { id: 'jolly', t: 'Polvere di stelle', d: 'Un tuo dado diventa jolly: vale qualsiasi ingrediente.', n: 2 },
  { id: 'extra', t: 'Il sesto dado', d: 'Lanci un dado in più.', n: 2 },
  { id: 'antidoto', t: 'Antidoto', d: 'Togli da te una maledizione normale. Nessuno prende punti.', n: 2 },
  { id: 'libero', t: 'Senza bersaglio', d: 'In questo turno puoi maledire anche chi ha la carta bersaglio.', n: 2 },
  { id: 'furto', t: 'Mano lesta', d: 'Prendi a caso una maledizione dalla mano di un altro.', n: 2 },
];

// Punti: al lancio e all'interruzione (li prende sempre chi ha lanciato la maledizione).
export const puntiLancio = (m) => Math.max(1, m.costo.length - 1);
export const puntiInterruzione = (m) => (m.costo.length >= 4 ? 2 : 1);
