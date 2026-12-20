// Le storie dell'escape room. Ogni storia ha 8 enigmi:
//   Facile    = gli enigmi con lvl 1 (4)
//   Medio     = lvl 1 e 2 (6)
//   Difficile = tutti (8), con il finale che usa i codici precedenti.
// L'ordine qui è quello narrativo: l'ultimo enigma di ogni livello resta ultimo,
// gli altri vengono mescolati a ogni partita.
// I tipi di enigma sono in escape-gen.js; qui ci sono solo testi e ingredienti.

const RIDDLES = {
  // Indovinelli scritti apposta per Pazziatata: niente classici da libro (ombra, eco, buco, sfinge),
  // che sono proprio quelli che ritornano in ogni escape room fatta in casa.
  moka: { lines: ['Ho la vita stretta e borbotto sul fuoco,', 'la mattina in casa sono la prima a parlare.'], a: ['moka', 'caffettiera'] },
  ombrellone: { lines: ['D\'estate pianto le radici nella sabbia,', 'a settembre mi chiudono e finisco in cantina.'], a: ['ombrellone'] },
  cerniera: { lines: ['Ho due file di denti che si stringono la mano,', 'chiudo la giacca salendo e la apro scendendo.'], a: ['cerniera', 'zip', 'lampo', 'cerniera lampo'] },
  presa: { lines: ['Ho due occhi e una bocca che non parla,', 'sto attaccata al muro', 'e se mi infili le dita ti mordo.'], a: ['presa', 'presa elettrica', 'spina'] },
  semaforo: { lines: ['Ho tre occhi uno sopra l\'altro,', 'ne apro uno alla volta', 'e tutti mi obbediscono, quasi.'], a: ['semaforo'] },
  ascensore: { lines: ['Abito in una stanza senza finestre,', 'salgo e scendo tutto il giorno', 'e le scale non le faccio mai.'], a: ['ascensore'] },
  scopa: { lines: ['Ho i capelli in basso e il manico in alto,', 'dove passo io la polvere scappa sotto il tappeto.'], a: ['scopa'] },
  telecomando: { lines: ['Comando la scatola grande dal divano,', 'e quando mi perdo sono sempre tra i cuscini.'], a: ['telecomando'] },
  sveglia: { lines: ['Sono puntuale come nessuno,', 'e proprio per questo', 'la mattina mi odiano tutti.'], a: ['sveglia'] },
  molletta: { lines: ['Ho due gambe e una molla nella pancia,', 'sul filo stringo i panni', 'e non li lascio scappare col vento.'], a: ['molletta', 'mollette', 'molletta per i panni'] },
  tappo: { lines: ['Sto sempre in cima e non comando niente,', 'quando salto io', 'comincia la festa.'], a: ['tappo', 'tappo dello spumante', 'turacciolo'] },
  scontrino: { lines: ['Mi danno a tutti quando pagano,', 'e quasi tutti mi buttano', 'appena fuori dalla porta.'], a: ['scontrino', 'ricevuta'] },
  panariello: { lines: ['Sono un cesto pieno di numeri,', 'la nonna mi scuote', 'e tutti trattengono il fiato.'], a: ['panariello', 'sacchetto della tombola', 'cestino della tombola'] },
  pastiera: { lines: ['Mi fanno con il grano e la ricotta,', 'profumo di fiori d\'arancio', 'e a Pasqua non manco su nessuna tavola.'], a: ['pastiera'] },
  baba: { lines: ['Sono piccolo, gonfio e un po\' ubriaco,', 'e a Napoli se sei una brava persona', 'ti dicono che sei come me.'], a: ['baba', 'babà'] },
  corno: { lines: ['Sono rosso, storto e a punta,', 'ma se mi compri da solo', 'non funziono.'], a: ['corno', 'cornetto', 'corno portafortuna', 'cornicello'] },
  ferro: { lines: ['Cammino solo sopra i vestiti', 'e lascio la strada liscia,', 'ma se mi fermi troppo ti lascio un\'impronta per sempre.'], a: ['ferro da stiro', 'ferro'] },
  calzino: { lines: ['In lavatrice entriamo in due,', 'e ne esce sempre uno solo.'], a: ['calzino', 'calzini', 'calza'] },
  password: { lines: ['Dovrei essere segreta', 'e invece mi scrivi su un post-it,', 'se mi dimentichi resti fuori.'], a: ['password', 'parola d ordine', 'parola chiave', 'codice'] },
  wifi: { lines: ['Non mi vedi e non mi tocchi,', 'ma se manco io per un minuto', 'in casa scoppia la guerra.'], a: ['wifi', 'wi fi', 'internet', 'rete', 'connessione'] },
  caricabatterie: { lines: ['Sto attaccato al muro per la coda,', 'alle feste tutti mi chiedono in prestito', 'e nessuno me lo restituisce.'], a: ['caricabatterie', 'caricatore', 'cavetto', 'caricabatteria'] },
  lievito: { lines: ['Sono poco e faccio crescere tanto,', 'ma se hai fretta', 'con me non concludi niente.'], a: ['lievito'] },
  forno: { lines: ['Ho la bocca sempre aperta e la pancia rovente,', 'mangio legna', 'e restituisco pizze.'], a: ['forno', 'forno a legna'] },
  faro: { lines: ['Abito da solo sugli scogli,', 'di notte faccio l\'occhiolino alle navi', 'e di giorno dormo.'], a: ['faro'] },
  salvagente: { lines: ['Ho un buco in mezzo e non affondo mai,', 'se ti stringi a me', 'non vai giù.'], a: ['salvagente', 'ciambella'] },
  biglietto: { lines: ['Mi timbrano una volta sola,', 'e se nessuno lo fa', 'il controllore timbra te.'], a: ['biglietto'] },
  binari: { lines: ['Siamo due fratelli che corrono vicini,', 'non ci tocchiamo mai', 'e arriviamo insieme in stazione.'], a: ['binari', 'binario', 'rotaie', 'rotaia'] },
  panettone: { lines: ['Arrivo a dicembre con il cappello alto,', 'e c\'è sempre qualcuno', 'che mi toglie l\'uvetta.'], a: ['panettone'] },
  statuina: { lines: ['Sto ferma un anno intero in una scatola,', 'a dicembre mi rimettono in strada', 'accanto al bue.'], a: ['statuina', 'pastore', 'pastorello', 'statuetta'] },
  renna: { lines: ['Ho le corna ma non sono un toro,', 'una notte all\'anno', 'faccio il giro del mondo tirando.'], a: ['renna', 'renne'] },
  calza: { lines: ['Mi appendono vuota e mi ritrovano piena,', 'ma se sei stato cattivo', 'dentro c\'è solo carbone.'], a: ['calza', 'calza della befana'] },
  dinosauro: { lines: ['Sono fatto di ossa e non ho più fame,', 'da milioni di anni', 'la gente fa la fila per guardarmi.'], a: ['dinosauro', 'scheletro', 'fossile'] },
  cornice: { lines: ['Abbraccio sempre i quadri,', 'ma nessuno', 'guarda mai me.'], a: ['cornice'] },
  specchio: { lines: ['Rispondo a ogni smorfia con la stessa smorfia,', 'e la mattina presto', 'nessuno mi trova simpatico.'], a: ['specchio'] },
  periscopio: { lines: ['Ho un collo lunghissimo che esce dal mare,', 'guardo fuori', 'senza far vedere chi guarda.'], a: ['periscopio'] },
  microscopio: { lines: ['Faccio diventare enorme quello che non vedi,', 'ma per guardarci dentro', 'devi chiudere un occhio.'], a: ['microscopio', 'lente', 'lente d ingrandimento'] },
  testamento: { lines: ['Lo scrivi pensando a quando non ci sarai,', 'e tutti lo leggono', 'appena te ne vai.'], a: ['testamento'] },
  maggiordomo: { lines: ['Apro la porta e servo il tè,', 'e nei gialli, chissà perché,', 'è sempre colpa mia.'], a: ['maggiordomo'] },
  margherita: { lines: ['Sono rotonda, rossa, bianca e verde,', 'e porto il nome', 'di una regina.'], a: ['margherita', 'pizza margherita', 'pizza'] },
  coriandoli: { lines: ['Siamo tanti, piccoli e colorati,', 'a Carnevale ci lanciano', 'e ci ritrovi in tasca fino a Pasqua.'], a: ['coriandoli', 'coriandolo'] },
};

export const STORIE = [
  {
    id: 'babbo',
    name: 'Il laboratorio di Babbo Natale',
    natale: true,
    intro: 'È la notte del 24. Siete rimasti chiusi nel laboratorio di Babbo Natale e la slitta parte a mezzanotte. Se non uscite in tempo, i regali non arrivano.',
    outro: 'La porta si apre sulla neve. Babbo Natale vi aspetta con la slitta già calda: i regali partiranno in tempo.',
    lose: 'Mezzanotte. La slitta è partita senza di voi, e qualcuno quest\'anno riceverà calzini al posto della PlayStation.',
    puzzles: [
      { lvl: 1, type: 'cifre', title: 'Il baule dei fiocchi', text: 'Un baule rosso, chiuso con un lucchetto. Sopra, un biglietto: «Ogni elfo ricorda una cifra».', p: { lock: 'il lucchetto del baule', objs: ['il pacco con il fiocco verde', 'il pacco a righe', 'la scatola dei biscotti', 'il sacco di iuta', 'la calza appesa'] } },
      { lvl: 1, type: 'anagramma', title: 'L\'etichetta strappata', text: 'Su un pacco c\'è un\'etichetta. Le lettere sono cadute e qualcuno le ha rimesse a caso.', p: { where: 'Sull\'etichetta', words: [{ w: 'PANETTONE', clue: 'si mangia a Natale ed è alto' }, { w: 'PRESEPE', clue: 'si costruisce con le statuine' }, { w: 'RENNA', clue: 'tira la slitta' }, { w: 'CAMINO', clue: 'Babbo Natale ci scende dentro' }] } , alt: [{ type: 'griglia', title: 'Il calendario dell\'Avvento', text: 'Le caselle del calendario hanno lettere al posto dei cioccolatini.', p: { lead: 'Il calendario è sullo schermo.', words: ['STELLA', 'SLITTA', 'CAMINO', 'REGALO', 'FIOCCO'] } }] },
      { lvl: 2, type: 'cesare', title: 'La lista dei buoni', text: 'La lista dei bambini buoni è scritta con il codice segreto degli elfi.', p: { where: 'In cima alla lista', words: ['STELLA', 'SLITTA', 'CAMINO', 'REGALO', 'FIOCCO'] } },
      { lvl: 1, type: 'conti', title: 'L\'inventario', text: 'Il registro degli elfi chiede un conto prima di aprire il magazzino.', p: { lead: 'Sul registro c\'è scritto come calcolare il codice del magazzino.', vars: [{ name: 'renne', text: 'Nella stalla dormono {n} renne.' }, { name: 'elfi', text: 'Al banco di lavoro ci sono {n} elfi.' }, { name: 'slitte', text: 'In garage ci sono {n} slitte.' }, { name: 'calze', text: 'Sul camino sono appese {n} calze.' }] } },
      { lvl: 3, type: 'sequenza', title: 'La macchina dei giocattoli', text: 'La macchina dei giocattoli si è bloccata. Sul pannello compaiono dei numeri.', p: { lead: 'Il pannello chiede il prossimo numero della serie.', unit: 'leva', units: 'leve', fem: true } },
      { lvl: 2, type: 'indovinello', title: 'Il quaderno di Babbo', text: 'Babbo Natale scrive indovinelli per passare il tempo. Uno è sparso sui fogli.', p: { lead: 'Il quaderno è a pezzi.', riddles: [RIDDLES.panettone, RIDDLES.renna, RIDDLES.calza, RIDDLES.sveglia, RIDDLES.tappo, RIDDLES.caricabatterie] } , alt: [{ type: 'bugiardo', title: 'Chi ha la chiave?', text: 'La chiave del magazzino è sparita. Gli elfi giurano di non saperne niente.', p: { lead: 'Gli elfi parlano uno alla volta.', item: 'la chiave del magazzino', people: ['Pino', 'Gelsomina', 'Tobia', 'Brina', 'Zenzero'] } }] },
      { lvl: 1, type: 'orologio', title: 'Il pendolo', text: 'Accanto alla porta c\'è un vecchio pendolo. La serratura è collegata alle lancette.', p: { lead: 'Sotto il pendolo c\'è un tastierino.', clock: 'il pendolo' } },
      { lvl: 3, type: 'finale', title: 'La porta della slitta', text: 'L\'ultima porta, quella che dà sulla slitta. Ha un tastierino e una targa d\'ottone.', p: { lead: 'Sulla targa c\'è scritto come ottenere il codice.', frag: 'Un elfo vi sussurra: «Babbo Natale non butta mai via niente. Neanche i codici».' } },
    ],
  },
  {
    id: 'tombola',
    name: 'La tombolata stregata',
    natale: true,
    intro: 'Notte di Santo Stefano, casa della nonna. Qualcuno ha estratto il 90 tre volte di fila e il panariello si è chiuso, con voi dentro la stanza. Per uscire bisogna finire la tombola.',
    outro: 'L\'ultimo numero esce, il panariello si riapre e la nonna grida «Tombola!». Siete liberi, e c\'è ancora il caffè.',
    lose: 'La nonna si è addormentata e il panariello pure. Ci riproverete a Capodanno.',
    puzzles: [
      { lvl: 1, type: 'indovinello', title: 'La cartella della zia', text: 'La zia ha scritto un indovinello sul retro della cartella.', p: { lead: 'La cartella è stata strappata.', riddles: [RIDDLES.panariello, RIDDLES.pastiera, RIDDLES.baba, RIDDLES.corno, RIDDLES.tappo, RIDDLES.scontrino] } , alt: [{ type: 'bugiardo', title: 'Chi ha nascosto il 90?', text: 'Il numero 90 è sparito dal panariello. Qualcuno al tavolo lo ha in tasca.', p: { lead: 'Al tavolo tutti si difendono.', item: 'il 90', people: ['zia Titina', 'zio Peppe', 'nonna Rosa', 'cugino Ciro', 'Assunta'] } }] },
      { lvl: 1, type: 'conti', title: 'I fagioli', text: 'Per segnare i numeri si usano i fagioli. Il codice della credenza è nascosto nei mucchietti.', p: { lead: 'Sulla credenza c\'è un biglietto con una formula.', vars: [{ name: 'fagioli rossi', text: 'Nel piattino ci sono {n} fagioli rossi.' }, { name: 'fagioli bianchi', text: 'Sulla cartella ci sono {n} fagioli bianchi.' }, { name: 'bucce', text: 'Sul tavolo ci sono {n} bucce di mandarino.' }, { name: 'cartelle', text: 'Lo zio sta giocando con {n} cartelle.' }] } },
      { lvl: 2, type: 'nascosta', title: 'Le smorfie', text: 'Ogni numero della tombola ha il suo significato. La nonna ha lasciato dei biglietti con dei disegni.', p: { lead: 'I biglietti sono sparsi tra di voi.', words: ['SMORFIA', 'TOMBOLA', 'CINQUINA', 'AMBO'] } },
      { lvl: 1, type: 'ordine', title: 'I premi', text: 'Sul tavolo ci sono i premi, ognuno con un valore in centesimi.', p: { lead: 'Il codice del cassetto dei premi si ottiene ordinandoli.', items: ['torrone', 'mandarino', 'struffoli', 'pandoro', 'caffè', 'roccocò', 'lenticchie', 'bottiglia di spumante'], unitOf: 'centesimi', min: 10, step: 5, big: 'caro', small: 'economico' } },
      { lvl: 3, type: 'cesare', title: 'Il numero misterioso', text: 'Sul panariello compare una parola in codice: è il nome di un numero della smorfia.', p: { where: 'Sul panariello', words: ['PAURA', 'GATTA', 'MORTO', 'PANZA', 'VECCHIA', 'CASA'] } , alt: [{ type: 'griglia', title: 'La cartella segreta', text: 'Una cartella della tombola ha lettere al posto dei numeri.', p: { lead: 'La cartella è sullo schermo.', words: ['PAURA', 'GATTA', 'MORTO', 'PANZA', 'CASA'] } }] },
      { lvl: 2, type: 'sequenza', title: 'I numeri estratti', text: 'La nonna segna i numeri estratti su un quaderno. Ne manca uno.', p: { lead: 'Il quaderno ha cinque righe numerate.', unit: 'riga', units: 'righe', fem: true } },
      { lvl: 1, type: 'cifre', title: 'La credenza', text: 'La credenza della nonna ha un lucchetto. Lei dice che il codice «lo sanno tutti».', p: { lock: 'il lucchetto della credenza', objs: ['il calendario di Padre Pio', 'la foto del matrimonio', 'il centrotavola', 'la tovaglia rossa', 'il piatto di struffoli'] } },
      { lvl: 3, type: 'finale', title: 'L\'ultimo numero', text: 'Il panariello si apre solo con il numero giusto.', p: { lead: 'La nonna ha un sorriso furbo.', frag: 'La nonna: «I numeri buoni li avete già trovati, a\' mammà».' } },
    ],
  },
  {
    id: 'presepe',
    name: 'Il presepe di San Gregorio',
    natale: true,
    intro: 'Via San Gregorio Armeno, chiusura della bottega. Il maestro pastoraio vi ha chiusi dentro per sbaglio, e le statuine hanno cominciato a muoversi.',
    outro: 'La serranda si alza, le statuine tornano al loro posto. Il maestro vi regala un pastorello per il disturbo.',
    lose: 'Si fa mattina. Il maestro vi trova addormentati accanto al bue e all\'asinello e vi mette in vetrina.',
    puzzles: [
      { lvl: 1, type: 'anagramma', title: 'Il cartellino', text: 'Ogni statuina ha un cartellino con il nome. Uno è tutto mescolato.', p: { where: 'Sul cartellino', words: [{ w: 'PASTORE', clue: 'porta le pecore' }, { w: 'ANGELO', clue: 'ha le ali' }, { w: 'PECORA', clue: 'fa bee' }, { w: 'STALLA', clue: 'ci sono il bue e l\'asinello' }] } , alt: [{ type: 'griglia', title: 'La vetrina', text: 'Nella vetrina le statuine sono su una scacchiera di lettere.', p: { lead: 'La vetrina è sullo schermo.', words: ['PASTORE', 'COMETA', 'ANGELO', 'STALLA'] } }] },
      { lvl: 1, type: 'ordine', title: 'Le statuine', text: 'Sullo scaffale ci sono statuine di altezze diverse.', p: { lead: 'Il cassetto si apre con le iniziali delle statuine in fila.', items: ['bue', 'asinello', 'pescatore', 'oste', 'zampognaro', 'lavandaia', 'magio', 'gallina'], unitOf: 'centimetri', min: 4, step: 1, big: 'alto', small: 'basso' } },
      { lvl: 2, type: 'indovinello', title: 'Benino che sogna', text: 'Benino, il pastore che dorme, parla nel sonno. Dice cose strane.', p: { lead: 'Ognuno di voi ha sentito una frase.', riddles: [RIDDLES.statuina, RIDDLES.corno, RIDDLES.pastiera, RIDDLES.baba, RIDDLES.lievito, RIDDLES.forno] } , alt: [{ type: 'bugiardo', title: 'Il bambinello sparito', text: 'Il bambinello non è più nella mangiatoia. Le statuine si accusano a vicenda.', p: { lead: 'Le statuine parlano, una alla volta.', item: 'il bambinello', people: ['Benino', 'Ciccibacco', 'Stefania', 'la lavandaia', 'il pescatore'] } }] },
      { lvl: 1, type: 'cifre', title: 'La cassa', text: 'Dietro al bancone c\'è la cassa, chiusa con un codice.', p: { lock: 'la cassa', objs: ['la statuina del pizzaiolo', 'il corno portafortuna', 'la grotta di sughero', 'la fontanella', 'il cesto di frutta finta'] } },
      { lvl: 3, type: 'nascosta', title: 'Il retro della bottega', text: 'Nel retro ci sono cassette con dei biglietti.', p: { lead: 'Le cassette sono numerate.', words: ['PASTORE', 'COMETA', 'SUGHERO', 'NATIVITA'] } },
      { lvl: 2, type: 'conti', title: 'La stella cometa', text: 'La stella cometa funziona a lampadine. Il quadro elettrico chiede un numero.', p: { lead: 'Sul quadro elettrico c\'è una formula.', vars: [{ name: 'lampadine', text: 'Sulla cometa ci sono {n} lampadine.' }, { name: 'pecore', text: 'Sulla collina ci sono {n} pecore.' }, { name: 'casette', text: 'Sul presepe ci sono {n} casette.' }, { name: 'stelle', text: 'Nel cielo di carta ci sono {n} stelle.' }] } },
      { lvl: 1, type: 'orologio', title: 'Il campanile', text: 'Il campanile del presepe ha un orologio vero. La porta della bottega è collegata a quello.', p: { lead: 'Accanto alla porta c\'è un tastierino.', clock: 'l\'orologio del campanile' } },
      { lvl: 3, type: 'finale', title: 'La serranda', text: 'La serranda si alza solo con il codice del maestro.', p: { lead: 'Sul motore della serranda c\'è un foglietto.', frag: 'Sul foglietto: «Il maestro usa sempre codici già usati in bottega».' } },
    ],
  },
  {
    id: 'treno',
    name: 'Il treno di mezzanotte',
    intro: 'Siete saliti sull\'ultimo treno. Il controllore è sparito, le porte sono bloccate e il treno non si ferma. Bisogna arrivare alla cabina di guida.',
    outro: 'Entrate in cabina e tirate il freno. Il treno si ferma dolcemente in una stazione che non è su nessuna mappa.',
    lose: 'Il treno continua a correre nella notte. Almeno il panorama è bello.',
    puzzles: [
      { lvl: 1, type: 'cifre', title: 'La valigia abbandonata', text: 'Nel portabagagli c\'è una valigia con un lucchetto a combinazione.', p: { lock: 'il lucchetto della valigia', objs: ['il biglietto timbrato', 'il giornale di ieri', 'l\'ombrello dimenticato', 'la targhetta del sedile', 'l\'adesivo sul finestrino'] } },
      { lvl: 1, type: 'indovinello', title: 'Il passeggero misterioso', text: 'Un passeggero con il cappello vi lascia un indovinello e scende al buio.', p: { lead: 'Ognuno di voi ha sentito una parte della frase.', riddles: [RIDDLES.biglietto, RIDDLES.binari, RIDDLES.semaforo, RIDDLES.caricabatterie, RIDDLES.wifi, RIDDLES.scontrino] } , alt: [{ type: 'bugiardo', title: 'Il biglietto smarrito', text: 'Il biglietto del controllore è sparito. Nella carrozza ci sono solo pochi passeggeri.', p: { lead: 'I passeggeri si difendono.', item: 'il biglietto', people: ['la signora col cane', 'lo studente', 'il signore col cappello', 'la suora', 'il ciclista'] } }] },
      { lvl: 2, type: 'orologio', title: 'L\'orario', text: 'Il tabellone dell\'orario è impazzito. Il codice della porta è un\'ora.', p: { lead: 'Sulla porta della carrozza c\'è un tastierino.', clock: 'il tabellone' } },
      { lvl: 1, type: 'anagramma', title: 'Il cartello', text: 'Il cartello della carrozza ha le lettere staccate.', p: { where: 'Sul cartello', words: [{ w: 'BINARIO', clue: 'ci passano sopra i treni' }, { w: 'STAZIONE', clue: 'dove il treno si ferma' }, { w: 'VAGONE', clue: 'un pezzo del treno' }, { w: 'BIGLIETTO', clue: 'va timbrato' }] } , alt: [{ type: 'griglia', title: 'La mappa della linea', text: 'La mappa della linea ferroviaria è una griglia di lettere.', p: { lead: 'La mappa è sullo schermo.', words: ['FRENO', 'BINARIO', 'CABINA', 'GALLERIA'] } }] },
      { lvl: 3, type: 'conti', title: 'Il vagone ristorante', text: 'La cassa del vagone ristorante è chiusa. Il cuoco ha lasciato i conti.', p: { lead: 'Sul bancone c\'è uno scontrino con una formula.', vars: [{ name: 'panini', text: 'Nella vetrina ci sono {n} panini.' }, { name: 'caffè', text: 'Sul bancone ci sono {n} tazzine di caffè.' }, { name: 'bottiglie', text: 'Nel frigo ci sono {n} bottiglie.' }, { name: 'tovaglioli', text: 'Sul tavolo ci sono {n} tovaglioli.' }] } },
      { lvl: 2, type: 'cesare', title: 'Il messaggio del controllore', text: 'Il controllore ha lasciato un messaggio cifrato sul blocchetto delle multe.', p: { where: 'Sul blocchetto', words: ['FRENO', 'BINARIO', 'CABINA', 'GALLERIA', 'SEMAFORO'] } },
      { lvl: 1, type: 'sequenza', title: 'Le carrozze', text: 'Ogni carrozza ha un numero, ma la targhetta dell\'ultima è caduta.', p: { lead: 'La porta della cabina chiede il numero della carrozza mancante.', unit: 'carrozza', units: 'carrozze', fem: true } },
      { lvl: 3, type: 'finale', title: 'La cabina di guida', text: 'La porta della cabina ha un tastierino rosso.', p: { lead: 'Sopra il tastierino c\'è un adesivo.', frag: 'L\'adesivo dice: «Il macchinista ricicla sempre i codici delle carrozze».' } },
    ],
  },
  {
    id: 'museo',
    name: 'Una notte al museo',
    intro: 'Vi siete nascosti nel bagno per vedere il museo di notte. Ora gli allarmi sono accesi e l\'uscita è chiusa. Avete fino all\'apertura.',
    outro: 'L\'allarme si spegne e la porta di servizio si apre. Il custode non si accorgerà di niente.',
    lose: 'Alle nove arriva il custode. Spiegare cosa ci facevate dentro sarà interessante.',
    puzzles: [
      { lvl: 1, type: 'ordine', title: 'La sala dei dinosauri', text: 'Nella sala ci sono scheletri di dinosauri, ognuno con un cartellino.', p: { lead: 'La vetrina si apre con le iniziali dei dinosauri in ordine.', items: ['tirannosauro', 'stegosauro', 'velociraptor', 'brachiosauro', 'diplodoco', 'anchilosauro', 'pterodattilo', 'iguanodonte'], unitOf: 'metri di lunghezza', min: 2, step: 1, big: 'lungo', small: 'corto' } },
      { lvl: 1, type: 'anagramma', title: 'Il quadro senza titolo', text: 'Un quadro ha la targhetta rovinata.', p: { where: 'Sulla targhetta', words: [{ w: 'TRAMONTO', clue: 'il sole va giù' }, { w: 'RITRATTO', clue: 'un quadro con una faccia' }, { w: 'NATURA', clue: 'nel quadro ci sono frutta e fiori: natura ...' }, { w: 'PAESAGGIO', clue: 'colline, alberi e un fiume' }] } , alt: [{ type: 'griglia', title: 'Il mosaico', text: 'Un mosaico romano è fatto di tessere con le lettere.', p: { lead: 'Il mosaico è sullo schermo.', words: ['STATUA', 'MUMMIA', 'FOSSILE', 'CORONA'] } }] },
      { lvl: 2, type: 'nascosta', title: 'L\'archivio', text: 'Nell\'archivio ci sono schede numerate.', p: { lead: 'Le schede sono sparse tra di voi.', words: ['STATUA', 'MUMMIA', 'FOSSILE', 'AFFRESCO'] } },
      { lvl: 1, type: 'cifre', title: 'La teca della corona', text: 'La teca con la corona d\'oro ha un codice.', p: { lock: 'la teca', objs: ['il cartellino della sala', 'la mappa del museo', 'il biglietto d\'ingresso', 'la guida audio', 'il catalogo'] } },
      { lvl: 3, type: 'sequenza', title: 'Le sale', text: 'Le sale sono numerate con una regola strana.', p: { lead: 'La porta di servizio chiede il numero della sala successiva.', unit: 'sala', units: 'sale', fem: true } },
      { lvl: 2, type: 'indovinello', title: 'La sfinge', text: 'Nella sala egizia una statua di sfinge pone un indovinello.', p: { lead: 'La sfinge parla a pezzi.', riddles: [RIDDLES.dinosauro, RIDDLES.cornice, RIDDLES.specchio, RIDDLES.password, RIDDLES.ascensore, RIDDLES.sveglia] } , alt: [{ type: 'bugiardo', title: 'La corona rubata', text: 'Durante la notte qualcuno ha preso la corona. Le persone ancora nel museo parlano.', p: { lead: 'Ognuno racconta la sua versione.', item: 'la corona', people: ['il custode', 'la guida', 'il restauratore', 'la turista', 'il pittore'] } }] },
      { lvl: 1, type: 'conti', title: 'Il guardaroba', text: 'Il guardaroba ha un tastierino.', p: { lead: 'Sul bancone del guardaroba c\'è un biglietto.', vars: [{ name: 'cappotti', text: 'Appesi ci sono {n} cappotti.' }, { name: 'ombrelli', text: 'Nel portaombrelli ci sono {n} ombrelli.' }, { name: 'gettoni', text: 'Sul bancone ci sono {n} gettoni.' }, { name: 'zaini', text: 'Sotto il bancone ci sono {n} zaini.' }] } },
      { lvl: 3, type: 'finale', title: 'L\'allarme', text: 'La centralina dell\'allarme chiede l\'ultimo codice.', p: { lead: 'Sulla centralina c\'è un post-it.', frag: 'Post-it del custode: «Il codice finale si fa con i codici del museo. Non lo dimenticare di nuovo».' } },
    ],
  },
  {
    id: 'faro',
    name: 'Il faro dell\'isola',
    intro: 'Una tempesta vi ha spinti sull\'isola. L\'unico riparo è il vecchio faro, ma la luce è spenta e una nave sta arrivando sugli scogli.',
    outro: 'La luce del faro si accende e taglia il buio. La nave cambia rotta all\'ultimo momento.',
    lose: 'La nave passa vicina, molto vicina. Per fortuna il capitano aveva il navigatore.',
    puzzles: [
      { lvl: 1, type: 'indovinello', title: 'Il diario del guardiano', text: 'Il guardiano del faro scriveva indovinelli sul diario.', p: { lead: 'Le pagine del diario sono sparse.', riddles: [RIDDLES.salvagente, RIDDLES.ombrellone, RIDDLES.faro, RIDDLES.molletta, RIDDLES.specchio, RIDDLES.cerniera] } , alt: [{ type: 'griglia', title: 'La carta nautica', text: 'La carta nautica è divisa in caselle, ognuna con una lettera.', p: { lead: 'La carta è sullo schermo.', words: ['ANCORA', 'MAREA', 'SCOGLIO', 'GABBIANO'] } }] },
      { lvl: 1, type: 'sequenza', title: 'I gradini', text: 'La scala a chiocciola ha dei numeri dipinti sui pianerottoli.', p: { lead: 'La botola in cima chiede il numero del pianerottolo dopo il quinto.', unit: 'pianerottolo', units: 'pianerottoli', fem: false } },
      { lvl: 2, type: 'cifre', title: 'La cassetta degli attrezzi', text: 'La cassetta degli attrezzi del guardiano è chiusa.', p: { lock: 'il lucchetto della cassetta', objs: ['la lanterna', 'la corda arrotolata', 'la bussola', 'il barometro', 'la rete da pesca'] } },
      { lvl: 1, type: 'cesare', title: 'Il messaggio in bottiglia', text: 'Sulla spiaggia c\'è una bottiglia con un messaggio cifrato.', p: { where: 'Nel messaggio', words: ['GABBIANO', 'ANCORA', 'TEMPESTA', 'SCOGLIO', 'MAREA'] } },
      { lvl: 3, type: 'orologio', title: 'La marea', text: 'La porta della lanterna si apre solo con la marea giusta.', p: { lead: 'Sul muro c\'è la tabella delle maree.', clock: 'l\'orologio della marea' } },
      { lvl: 2, type: 'anagramma', title: 'La bandiera', text: 'Le bandiere di segnalazione formano una parola mescolata.', p: { where: 'Sulle bandiere', words: [{ w: 'NAUFRAGIO', clue: 'quando la nave affonda' }, { w: 'BUSSOLA', clue: 'indica il nord' }, { w: 'TIMONE', clue: 'serve a girare la nave' }, { w: 'FARO', clue: 'ci siete dentro' }] } , alt: [{ type: 'bugiardo', title: 'La chiave della lanterna', text: 'Qualcuno sull\'isola ha la chiave della lanterna.', p: { lead: 'Gli abitanti dell\'isola parlano.', item: 'la chiave della lanterna', people: ['il pescatore', 'la guardiana', 'il mozzo', 'il capitano', 'la cuoca'] } }] },
      { lvl: 1, type: 'conti', title: 'Il generatore', text: 'Il generatore della luce chiede un numero per ripartire.', p: { lead: 'Sul generatore c\'è un\'istruzione.', vars: [{ name: 'taniche', text: 'Nel ripostiglio ci sono {n} taniche.' }, { name: 'lampade', text: 'Sulla mensola ci sono {n} lampade.' }, { name: 'gabbiani', text: 'Sulla ringhiera ci sono {n} gabbiani.' }, { name: 'barche', text: 'Dalla finestra vedete {n} barche.' }] } },
      { lvl: 3, type: 'finale', title: 'La lanterna', text: 'La grande lanterna ha un ultimo pannello di controllo.', p: { lead: 'Sul pannello è inciso un messaggio.', frag: 'Inciso sul pannello: «Ogni guardiano lascia i suoi numeri a chi viene dopo».' } },
    ],
  },
  {
    id: 'villa',
    name: 'L\'eredità dello zio',
    intro: 'Lo zio ricchissimo vi ha lasciato la villa, ma con una condizione: il testamento è chiuso in cassaforte e la villa si chiude a chiave alle otto. Chi apre la cassaforte prima, eredita.',
    outro: 'La cassaforte si apre. Dentro c\'è il testamento e un biglietto dello zio: «Lo sapevo che ce l\'avreste fatta. Dividetevi tutto e non litigate».',
    lose: 'Le otto. La villa si chiude e il testamento resta lì. Lo zio, da lassù, ride.',
    puzzles: [
      { lvl: 1, type: 'cifre', title: 'Lo scrittoio', text: 'Lo scrittoio dello zio ha un cassetto con il codice.', p: { lock: 'il cassetto dello scrittoio', objs: ['la foto dello zio in barca', 'il fermacarte', 'la penna stilografica', 'la lettera mai spedita', 'la scatola di sigari'] } },
      { lvl: 1, type: 'nascosta', title: 'La biblioteca', text: 'In biblioteca alcuni libri hanno un segnalibro numerato.', p: { lead: 'I segnalibri sono sparsi tra di voi.', words: ['EREDITA', 'NOTAIO', 'VILLA', 'TESORO'] } , alt: [{ type: 'griglia', title: 'La scacchiera', text: 'La scacchiera dello zio ha lettere al posto dei pezzi.', p: { lead: 'La scacchiera è sullo schermo.', words: ['NOTAIO', 'TESORO', 'VILLA', 'EREDE'] } }] },
      { lvl: 2, type: 'ordine', title: 'I ritratti di famiglia', text: 'Nel corridoio ci sono i ritratti degli antenati, con l\'anno di nascita.', p: { lead: 'Il pannello segreto si apre con le iniziali in ordine.', items: ['bisnonno', 'zia Carmela', 'nonna', 'Ernesto', 'Filomena', 'Gennaro', 'Ida', 'Matilde'], pre: 'nato nel', unitOf: '', min: 1880, step: 3, big: 'giovane', small: 'vecchio' } },
      { lvl: 1, type: 'indovinello', title: 'Il pappagallo', text: 'Il pappagallo dello zio ripete un indovinello, ma a pezzi.', p: { lead: 'Ognuno di voi ha sentito un pezzo.', riddles: [RIDDLES.testamento, RIDDLES.maggiordomo, RIDDLES.cornice, RIDDLES.specchio, RIDDLES.scopa, RIDDLES.ferro] } , alt: [{ type: 'bugiardo', title: 'Il testamento nascosto', text: 'I parenti sono arrivati tutti insieme. Uno di loro ha già trovato il testamento.', p: { lead: 'I parenti si accusano a vicenda.', item: 'il testamento', people: ['cugino Arturo', 'zia Concetta', 'il maggiordomo', 'la cuoca', 'nipote Lia'] } }] },
      { lvl: 3, type: 'cesare', title: 'Il diario cifrato', text: 'Il diario dello zio è scritto in codice.', p: { where: 'Sull\'ultima pagina', words: ['TESTAMENTO', 'CASSAFORTE', 'EREDE', 'NOTAIO'] } },
      { lvl: 2, type: 'conti', title: 'La cantina', text: 'La porta della cantina ha un tastierino.', p: { lead: 'Sulla porta della cantina c\'è una formula.', vars: [{ name: 'bottiglie', text: 'Nello scaffale ci sono {n} bottiglie.' }, { name: 'barili', text: 'In fondo ci sono {n} barili.' }, { name: 'salami', text: 'Appesi al soffitto ci sono {n} salami.' }, { name: 'casse', text: 'Per terra ci sono {n} casse.' }] } },
      { lvl: 1, type: 'orologio', title: 'Il pendolo del salone', text: 'Il pendolo del salone è fermo. Lo zio diceva sempre che l\'ora giusta apre tutto.', p: { lead: 'Sotto il pendolo c\'è un tastierino.', clock: 'il pendolo' } },
      { lvl: 3, type: 'finale', title: 'La cassaforte', text: 'Eccola, la cassaforte. Ha un tastierino con le cifre consumate.', p: { lead: 'Sulla cassaforte c\'è un biglietto dello zio.', frag: 'Biglietto dello zio: «Io i codici li riciclo».' } },
    ],
  },
  {
    id: 'sottomarino',
    name: 'Il sottomarino',
    intro: 'Visita guidata su un vecchio sottomarino. Il portellone si è chiuso, il sottomarino si è staccato dal molo e sta scendendo. L\'aria basta per poco.',
    outro: 'Il portellone si apre e respirate aria di mare. Il sottomarino torna a galla con un rumore di balena.',
    lose: 'Il sottomarino tocca il fondo. Per fortuna era solo un simulatore, e qualcuno accende la luce.',
    puzzles: [
      { lvl: 1, type: 'sequenza', title: 'Il sonar', text: 'Il sonar fa bip con dei numeri.', p: { lead: 'Il pannello del sonar chiede il prossimo numero.', unit: 'segnale', units: 'segnali', fem: false } },
      { lvl: 1, type: 'anagramma', title: 'Il periscopio', text: 'Dal periscopio vedete un cartello con le lettere mescolate.', p: { where: 'Sul cartello', words: [{ w: 'PERISCOPIO', clue: 'serve a guardare fuori' }, { w: 'BALENA', clue: 'è grande e nuota vicino a voi' }, { w: 'OSSIGENO', clue: 'vi serve per respirare' }, { w: 'PROFONDITA', clue: 'quanto siete sotto' }] } , alt: [{ type: 'griglia', title: 'Lo schermo radar', text: 'Lo schermo radar mostra una griglia di lettere.', p: { lead: 'Il radar è sullo schermo.', words: ['SONAR', 'ELICA', 'BOMBOLA', 'RADAR'] } }] },
      { lvl: 2, type: 'cifre', title: 'L\'armadietto', text: 'L\'armadietto del capitano è chiuso.', p: { lock: 'l\'armadietto', objs: ['la carta nautica', 'il cappello del capitano', 'la torcia', 'il giubbotto di salvataggio', 'la radio'] } },
      { lvl: 1, type: 'conti', title: 'Le bombole', text: 'Il registro dell\'ossigeno chiede un numero.', p: { lead: 'Sul registro c\'è una formula.', vars: [{ name: 'bombole', text: 'Nel deposito ci sono {n} bombole.' }, { name: 'valvole', text: 'Sul tubo ci sono {n} valvole.' }, { name: 'brande', text: 'Nella cabina ci sono {n} brande.' }, { name: 'oblò', text: 'Contate {n} oblò.' }] } },
      { lvl: 3, type: 'nascosta', title: 'Il codice morse', text: 'La radio trasmette messaggi su biglietti numerati.', p: { lead: 'I messaggi sono sparsi tra di voi.', words: ['EMERSIONE', 'SALVEZZA', 'CAPITANO', 'MARINAIO'] } },
      { lvl: 2, type: 'orologio', title: 'Il turno di guardia', text: 'Il portello del ponte si apre solo al cambio di turno.', p: { lead: 'Sul portello c\'è un tastierino.', clock: 'l\'orologio di bordo' } },
      { lvl: 1, type: 'indovinello', title: 'Il motto del capitano', text: 'Sul muro della cabina c\'è il motto del capitano, scritto a pezzi.', p: { lead: 'Il motto è spezzato.', riddles: [RIDDLES.periscopio, RIDDLES.salvagente, RIDDLES.ascensore, RIDDLES.cerniera, RIDDLES.sveglia, RIDDLES.calzino] } , alt: [{ type: 'bugiardo', title: 'Le chiavi del portellone', text: 'L\'equipaggio è sospettoso: qualcuno ha le chiavi del portellone.', p: { lead: 'I marinai parlano.', item: 'le chiavi', people: ['il cuoco', 'il nostromo', 'la radiotelegrafista', 'il mozzo', 'il medico'] } }] },
      { lvl: 3, type: 'finale', title: 'Il portellone', text: 'Il portellone di emersione ha l\'ultimo tastierino.', p: { lead: 'Accanto c\'è un\'istruzione del capitano.', frag: 'Istruzione del capitano: «Il codice di emersione si fa con i codici di bordo».' } },
    ],
  },
  {
    id: 'pizzeria',
    name: 'La pizzeria di Don Ciro',
    intro: 'Siete andati a cena da Don Ciro. Dopo la chiusura vi ha chiusi dentro per errore ed è partito per Ischia. Il forno è ancora acceso.',
    outro: 'La porta si apre. Sul bancone Don Ciro ha lasciato una margherita per voi, con un biglietto: «Scusate, guagliù».',
    lose: 'Domani mattina Don Ciro vi troverà addormentati sul bancone, e vi farà pagare anche la colazione.',
    puzzles: [
      { lvl: 1, type: 'conti', title: 'Il conto', text: 'Sul bancone c\'è il conto del vostro tavolo. Il codice della cassa è lì.', p: { lead: 'Sul conto c\'è una formula scritta a penna.', vars: [{ name: 'margherite', text: 'Avete ordinato {n} margherite.' }, { name: 'birre', text: 'Avete bevuto {n} birre.' }, { name: 'fritture', text: 'Sono arrivate {n} fritture.' }, { name: 'babà', text: 'Al dolce, {n} babà.' }] } },
      { lvl: 1, type: 'anagramma', title: 'Il menù', text: 'Un piatto del menù ha le lettere mescolate.', p: { where: 'Sul menù', words: [{ w: 'MARGHERITA', clue: 'la pizza più famosa' }, { w: 'MOZZARELLA', clue: 'bianca, si scioglie sulla pizza' }, { w: 'CALZONE', clue: 'una pizza chiusa' }, { w: 'FRITTATINA', clue: 'di pasta, si mangia prima della pizza' }] } , alt: [{ type: 'griglia', title: 'Le piastrelle', text: 'Le piastrelle dietro al forno hanno delle lettere.', p: { lead: 'Il muro è sullo schermo.', words: ['BASILICO', 'FARINA', 'LIEVITO', 'POMODORO'] } }] },
      { lvl: 2, type: 'ordine', title: 'Le pizze sul bancone', text: 'Sul bancone ci sono pizze con prezzi diversi.', p: { lead: 'Il cassetto si apre con le iniziali delle pizze in ordine di prezzo.', items: ['margherita', 'diavola', 'capricciosa', 'marinara', 'quattro formaggi', 'bufala', 'salsiccia e friarielli', 'ortolana'], unitOf: 'euro', min: 4, step: 1, big: 'caro', small: 'economico' } },
      { lvl: 1, type: 'cifre', title: 'La cassa', text: 'La cassa di Don Ciro ha un codice.', p: { lock: 'la cassa', objs: ['la foto di Maradona', 'il santino', 'il corno rosso', 'la pala del forno', 'il barattolo dell\'origano'] } },
      { lvl: 3, type: 'cesare', title: 'La ricetta segreta', text: 'La ricetta segreta dell\'impasto è scritta in codice.', p: { where: 'Sul foglio unto', words: ['LIEVITO', 'IMPASTO', 'BASILICO', 'POMODORO', 'FARINA'] } },
      { lvl: 2, type: 'indovinello', title: 'Il pizzaiolo filosofo', text: 'Il pizzaiolo ha scritto un indovinello sul cartone della pizza.', p: { lead: 'Il cartone è strappato in pezzi.', riddles: [RIDDLES.margherita, RIDDLES.forno, RIDDLES.lievito, RIDDLES.baba, RIDDLES.moka, RIDDLES.scontrino] } , alt: [{ type: 'bugiardo', title: 'La ricetta scomparsa', text: 'La ricetta di Don Ciro è sparita. In cucina c\'erano solo i dipendenti.', p: { lead: 'I dipendenti si difendono.', item: 'la ricetta', people: ['Gennaro', 'Carmela', 'Totò', 'Nunzia', 'Pasquale'] } }] },
      { lvl: 1, type: 'sequenza', title: 'Le comande', text: 'Le comande appese hanno un numero. Una è caduta.', p: { lead: 'Il gancio della porta chiede il numero della comanda mancante.', unit: 'comanda', units: 'comande', fem: true } },
      { lvl: 3, type: 'finale', title: 'La porta sul retro', text: 'La porta sul retro ha un tastierino unto di olio.', p: { lead: 'C\'è un biglietto attaccato con lo scotch.', frag: 'Biglietto di Don Ciro: «Ciro non spreca niente, manco i numeri».' } },
    ],
  },
  {
    id: 'scienziato',
    name: 'Il laboratorio dello scienziato',
    intro: 'Lo scienziato pazzo vi ha invitati a vedere la sua invenzione. Poi è entrato nella macchina del tempo ed è sparito. Il laboratorio si autodistrugge tra poco.',
    outro: 'Il conto alla rovescia si ferma a un secondo dalla fine. Dalla macchina esce lo scienziato con un dinosauro al guinzaglio.',
    lose: 'Puff. Il laboratorio si riempie di schiuma rosa. Nessuno si è fatto male, ma i capelli non torneranno normali per un mese.',
    puzzles: [
      { lvl: 1, type: 'cesare', title: 'La lavagna', text: 'Sulla lavagna c\'è una formula, e sotto una parola in codice.', p: { where: 'Sulla lavagna', words: ['ATOMO', 'PROVETTA', 'ROBOT', 'ENERGIA', 'FORMULA'] } , alt: [{ type: 'griglia', title: 'La tavola periodica', text: 'La tavola periodica dello scienziato ha lettere strane.', p: { lead: 'La tavola è sullo schermo.', words: ['ATOMO', 'ROBOT', 'ENERGIA', 'PROVETTA'] } }] },
      { lvl: 1, type: 'ordine', title: 'Le provette', text: 'Sul tavolo ci sono provette con liquidi colorati e la temperatura scritta sopra.', p: { lead: 'Il frigorifero si apre con le iniziali delle provette in ordine.', items: ['azzurro', 'giallo', 'rosso', 'verde', 'nero', 'lilla', 'bianco', 'oro'], unitOf: 'gradi', min: 5, step: 5, big: 'caldo', small: 'freddo' } },
      { lvl: 2, type: 'sequenza', title: 'Il computer', text: 'Il computer dello scienziato chiede il prossimo numero della serie.', p: { lead: 'Sullo schermo c\'è una richiesta.', unit: 'esperimento', units: 'esperimenti', fem: false } },
      { lvl: 1, type: 'indovinello', title: 'Il robot assistente', text: 'Il robot assistente risponde solo a chi risolve il suo indovinello.', p: { lead: 'Il robot parla a pezzi, con la voce metallica.', riddles: [RIDDLES.microscopio, RIDDLES.presa, RIDDLES.telecomando, RIDDLES.password, RIDDLES.wifi, RIDDLES.coriandoli] } , alt: [{ type: 'bugiardo', title: 'Il telecomando', text: 'Il telecomando della macchina del tempo è sparito.', p: { lead: 'Nel laboratorio parlano tutti, anche gli animali.', item: 'il telecomando', people: ['il robot', 'il criceto', 'l\'assistente', 'il pappagallo', 'la gatta'] } }] },
      { lvl: 3, type: 'cifre', title: 'La cassaforte delle formule', text: 'Le formule segrete sono in una cassaforte.', p: { lock: 'la cassaforte', objs: ['il microscopio', 'la tavola periodica', 'il camice', 'la lampada al plasma', 'il criceto sulla ruota'] } },
      { lvl: 2, type: 'anagramma', title: 'L\'invenzione', text: 'Il nome dell\'invenzione sul progetto è mescolato.', p: { where: 'Sul progetto', words: [{ w: 'TELETRASPORTO', clue: 'ti sposta da un posto all\'altro in un attimo' }, { w: 'CALAMITA', clue: 'attira il ferro' }, { w: 'TELESCOPIO', clue: 'guarda le stelle' }, { w: 'LABORATORIO', clue: 'dove siete' }] } },
      { lvl: 1, type: 'orologio', title: 'Il conto alla rovescia', text: 'L\'orologio dell\'autodistruzione ha un tastierino per fermarlo.', p: { lead: 'Sul quadrante c\'è un tastierino.', clock: 'l\'orologio del laboratorio' } },
      { lvl: 3, type: 'finale', title: 'La macchina del tempo', text: 'La macchina del tempo ha l\'ultimo pannello.', p: { lead: 'Sul pannello lampeggia una scritta.', frag: 'Scritta sul pannello: «I codici del passato aprono il futuro».' } },
    ],
  },
];


/* ---------- Più varietà ----------
   Le storie qui sopra restano come sono; da qui in giù si aggiungono, storia per storia,
   parole, indovinelli e gli enigmi nuovi (chi siede dove, simboli, mappa, bilancia).
   Ogni enigma nuovo diventa un'alternativa di uno slot esistente dello stesso genere,
   così il numero di enigmi per livello non cambia ma due partite si somigliano molto meno. */

const RIDDLES2 = {
  scolapasta: { lines: ['Ho più buchi di una scusa,', 'la pasta resta con me', 'e l\'acqua se ne va giù.'], a: ['scolapasta', 'colapasta', 'colino'] },
  grattugia: { lines: ['Sono tutta punte e niente cattiveria,', 'il formaggio quando mi vede', 'si fa piccolo piccolo.'], a: ['grattugia'] },
  lavatrice: { lines: ['Giro, giro e non vado da nessuna parte,', 'mangio panni sporchi', 'e li restituisco profumati.'], a: ['lavatrice'] },
  zerbino: { lines: ['Sto davanti alla porta e saluto tutti,', 'ma tutti, entrando,', 'si puliscono i piedi su di me.'], a: ['zerbino', 'tappetino'] },
  citofono: { lines: ['Abito accanto al portone,', 'quando suonano rispondo «chi è?»', 'e quasi sempre è il corriere.'], a: ['citofono'] },
  tapparella: { lines: ['La sera mi abbasso, la mattina mi alzo,', 'e se mi tiri troppo forte', 'resto storta per un mese.'], a: ['tapparella', 'serranda', 'persiana'] },
  pallone: { lines: ['Mi prendono a calci e sono felice,', 'ma se finisco sul balcone del vicino', 'non torno più.'], a: ['pallone', 'palla'] },
  bussola: { lines: ['Ho un ago e non cucio,', 'guardo sempre dalla stessa parte', 'e chi si perde chiede a me.'], a: ['bussola'] },
  candela: { lines: ['Più faccio luce più mi accorcio,', 'e alla fine della festa', 'qualcuno mi spegne con un soffio.'], a: ['candela', 'candelina'] },
  ancora: { lines: ['Sono pesante e scendo giù,', 'quando tocco il fondo', 'la barca si ferma e riposa.'], a: ['ancora'] },
  valigia: { lines: ['Ho una maniglia e due ruote,', 'mi riempi prima di partire', 'e non mi chiudo mai al primo colpo.'], a: ['valigia', 'trolley'] },
  fischietto: { lines: ['Sono piccolo e ho una pallina in pancia,', 'quando l\'arbitro mi bacia', 'si fermano tutti.'], a: ['fischietto'] },
  torcia: { lines: ['Porto il sole in tasca,', 'di giorno non mi cerca nessuno', 'e quando salta la luce mi cercano tutti.'], a: ['torcia', 'pila', 'lampadina'] },
  termometro: { lines: ['Mi mettono sotto il braccio,', 'e se dico un numero alto', 'domani resti a casa.'], a: ['termometro'] },
  struffoli: { lines: ['Siamo palline fritte e appiccicose,', 'ci tiene insieme il miele', 'e sopra ci piovono i diavoletti.'], a: ['struffoli', 'struffolo'] },
  presepe: { lines: ['Ogni anno mi rifai con il muschio,', 'una grotta e un fiume di carta stagnola,', 'e il bambino arriva solo a mezzanotte.'], a: ['presepe', 'presepio'] },
  pentola: { lines: ['Sto sul fuoco con il cappello che balla,', 'dentro l\'acqua borbotta', 'e aspetto che qualcuno butti la pasta.'], a: ['pentola'] },
  binocolo: { lines: ['Ho due occhi e niente faccia,', 'avvicino quello che è lontano', 'ma solo se mi guardi dentro.'], a: ['binocolo', 'cannocchiale'] },
  francobollo: { lines: ['Sono piccolo, dentellato e viaggio tanto,', 'ma sempre attaccato', 'all\'angolo di una busta.'], a: ['francobollo'] },
  ventilatore: { lines: ['Ad agosto tutti mi vogliono bene,', 'giro la testa di qua e di là', 'e soffio senza mai stancarmi.'], a: ['ventilatore', 'ventaglio'] },
};

// Parole nuove per gli enigmi che ci sono già: si aggiungono a quelle della storia.
const MORE = {
  babbo: {
    anagramma: [{ w: 'BISCOTTO', clue: 'lo lasciate a Babbo Natale con il latte' }, { w: 'SLITTA', clue: 'vola trainata dalle renne' }, { w: 'ELFO', clue: 'piccolo aiutante con le orecchie a punta' }, { w: 'NASTRO', clue: 'chiude il pacco con un fiocco' }],
    cesare: ['RENNA', 'BISCOTTO', 'CAMPANA', 'PACCO', 'CAMINO'],
    griglia: ['RENNA', 'PACCO', 'NASTRO', 'CANDELA'],
    riddles: ['candela', 'struffoli', 'francobollo'],
  },
  tombola: {
    cesare: ['TERNO', 'QUATERNA', 'AMBO', 'CARTELLA'],
    griglia: ['AMBO', 'TERNO', 'FAGIOLI', 'NONNA'],
    nascosta: ['QUATERNA', 'TERNO', 'FAGIOLI', 'CARTELLA'],
    riddles: ['struffoli', 'pentola', 'citofono'],
  },
  presepe: {
    anagramma: [{ w: 'COMETA', clue: 'la stella con la coda' }, { w: 'MUSCHIO', clue: 'verde e morbido, fa da prato' }, { w: 'GROTTA', clue: 'ci nasce il bambinello' }, { w: 'ZAMPOGNA', clue: 'la suonano i pastori a dicembre' }],
    griglia: ['GROTTA', 'MUSCHIO', 'BOTTEGA', 'PASTORE'],
    nascosta: ['GROTTA', 'BOTTEGA', 'ZAMPOGNA', 'MUSCHIO'],
    riddles: ['presepe', 'candela', 'zerbino'],
  },
  treno: {
    anagramma: [{ w: 'CONTROLLORE', clue: 'vuole vedere il biglietto' }, { w: 'BINOCOLO', clue: 'serve a guardare lontano dal finestrino' }, { w: 'VALIGIA', clue: 'la mettete sopra la testa' }, { w: 'RITARDO', clue: 'quello che ha quasi sempre il treno' }],
    cesare: ['VAGONE', 'RITARDO', 'STAZIONE', 'VALIGIA'],
    griglia: ['VALIGIA', 'VAGONE', 'RITARDO', 'STAZIONE'],
    riddles: ['valigia', 'fischietto', 'francobollo'],
  },
  museo: {
    anagramma: [{ w: 'SCULTURA', clue: 'opera di marmo o di bronzo' }, { w: 'CUSTODE', clue: 'sorveglia le sale' }, { w: 'ANFORA', clue: 'vaso antico con due manici' }, { w: 'PENNELLO', clue: 'lo usa il pittore' }],
    griglia: ['ANFORA', 'CUSTODE', 'PENNELLO', 'GALLERIA'],
    nascosta: ['SCULTURA', 'ANFORA', 'PENNELLO', 'CUSTODE'],
    riddles: ['binocolo', 'torcia', 'francobollo'],
  },
  faro: {
    anagramma: [{ w: 'GABBIANO', clue: 'uccello che ruba i panini in spiaggia' }, { w: 'ANCORA', clue: 'ferma la barca sul fondo' }, { w: 'TEMPESTA', clue: 'vento, onde e lampi' }, { w: 'CONCHIGLIA', clue: 'se la avvicini all\'orecchio senti il mare' }],
    cesare: ['FARO', 'NAUFRAGIO', 'TIMONE', 'CONCHIGLIA', 'BUSSOLA'],
    griglia: ['TIMONE', 'BUSSOLA', 'TEMPESTA', 'ONDA'],
    riddles: ['ancora', 'bussola', 'torcia'],
  },
  villa: {
    anagramma: [{ w: 'CANDELABRO', clue: 'regge più candele insieme' }, { w: 'BIBLIOTECA', clue: 'la stanza dei libri' }, { w: 'RITRATTO', clue: 'il quadro dello zio' }, { w: 'SOFFITTA', clue: 'la stanza sotto il tetto' }],
    cesare: ['EREDITA', 'SOFFITTA', 'RITRATTO', 'BIBLIOTECA'],
    griglia: ['CANTINA', 'SOFFITTA', 'RITRATTO', 'CHIAVE'],
    nascosta: ['CANTINA', 'SOFFITTA', 'RITRATTO', 'TESTAMENTO'],
    riddles: ['candela', 'tapparella', 'citofono'],
  },
  sottomarino: {
    anagramma: [{ w: 'SOTTOMARINO', clue: 'ci siete dentro' }, { w: 'BUSSOLA', clue: 'indica il nord' }, { w: 'MEDUSA', clue: 'trasparente e punge' }, { w: 'TORPEDINE', clue: 'pesce che dà la scossa' }],
    griglia: ['MEDUSA', 'BUSSOLA', 'POLIPO', 'OBLO'],
    nascosta: ['BUSSOLA', 'POLIPO', 'MEDUSA', 'OSSIGENO'],
    riddles: ['ancora', 'bussola', 'termometro'],
  },
  pizzeria: {
    anagramma: [{ w: 'CORNICIONE', clue: 'il bordo gonfio della pizza' }, { w: 'BASILICO', clue: 'la foglia verde sulla margherita' }, { w: 'PALETTA', clue: 'serve a infornare la pizza' }, { w: 'FRIARIELLI', clue: 'verdura amara, con la salsiccia' }],
    cesare: ['FORNO', 'CORNICIONE', 'MARINARA', 'PALETTA'],
    griglia: ['FORNO', 'PALETTA', 'ORIGANO', 'IMPASTO'],
    riddles: ['scolapasta', 'grattugia', 'pentola'],
  },
  scienziato: {
    anagramma: [{ w: 'MAGNETE', clue: 'attira le graffette' }, { w: 'PROVETTA', clue: 'tubicino di vetro' }, { w: 'ESPERIMENTO', clue: 'si fa per vedere se una cosa funziona' }, { w: 'FULMINE', clue: 'scarica elettrica nel cielo' }],
    cesare: ['MAGNETE', 'FULMINE', 'CIRCUITO', 'PLASMA'],
    griglia: ['FORMULA', 'MAGNETE', 'PLASMA', 'CIRCUITO'],
    riddles: ['termometro', 'ventilatore', 'lavatrice'],
  },
};

// Gli enigmi nuovi, ambientati in ogni storia.
// posti: chi siede dove. simboli: parola scritta in simboli. mappa: mosse su una griglia. bilancia: pesi in catena.
const EXTRA = {
  babbo: {
    posti: { title: 'La foto di gruppo', text: 'Sulla parete c\'è la foto di gruppo degli elfi, ma è sbiadita. Gli elfi si ricordano più o meno dove stavano.', p: { lead: 'Il cassetto delle foto chiede un nome.', where: 'sulla panca della foto', people: ['Pino', 'Gelsomina', 'Tobia', 'Brina', 'Zenzero'] } },
    simboli: { title: 'Le scatole marcate', text: 'Ogni scatola ha un simbolo dipinto sopra. Messi in fila dicono una parola.', p: { lead: 'I simboli sono sullo schermo.', words: ['RENNE', 'REGALO', 'STELLA', 'CAMINO', 'PACCO', 'SLITTA'] } },
    mappa: { title: 'Il percorso della slitta', text: 'La mappa dei tetti è una griglia di lettere. Le renne hanno lasciato le mosse del giro.', p: { lead: 'La mappa dei tetti è sullo schermo.', words: ['NEVE', 'RENNA', 'STELLA', 'PACCO', 'CAMINO', 'REGALO', 'FIOCCO'] } },
    bilancia: { title: 'La bilancia dei sacchi', text: 'I sacchi dei regali vanno pesati prima di caricarli sulla slitta.', p: { lead: 'Sulla bilancia c\'è un cartellino.', box: 'sacca', boxes: 'le sacche dei regali sono:', unit: 'chili' } },
  },
  tombola: {
    posti: { title: 'I posti a tavola', text: 'Chi era seduto vicino a chi quando è uscito il 90? Ognuno ricorda un pezzo.', p: { lead: 'La nonna vuole un nome.', where: 'dal lato della finestra', people: ['zia Titina', 'zio Peppe', 'nonna Rosa', 'cugino Ciro', 'Assunta'] } },
    simboli: { title: 'La cartella dei segni', text: 'Su una cartella vecchissima, al posto dei numeri, ci sono dei segni.', p: { lead: 'La cartella è sullo schermo.', words: ['AMBO', 'TERNO', 'CINQUINA', 'TOMBOLA', 'NONNA', 'PAURA'] } },
    mappa: { title: 'Il tabellone', text: 'Il tabellone della tombola è diventato una griglia di lettere. Lo zio detta le mosse.', p: { lead: 'Il tabellone è sullo schermo.', words: ['AMBO', 'TERNO', 'NONNA', 'GATTA', 'PANZA', 'CASA', 'MORTO'] } },
    bilancia: { title: 'I barattoli di fagioli', text: 'I fagioli per segnare i numeri stanno in barattoli colorati, e la nonna li pesa tutti.', p: { lead: 'Sulla credenza c\'è la bilancia da cucina.', box: 'scatola', boxes: 'le scatole di fagioli sono:', unit: 'etti' } },
  },
  presepe: {
    posti: { title: 'Lo scaffale dei pastori', text: 'Le statuine si sono mosse sullo scaffale. Ognuna dice dove si ricorda di stare.', p: { lead: 'Il maestro vuole sapere chi va dove.', where: 'sullo scaffale', people: ['Benino', 'Ciccibacco', 'Stefania', 'la lavandaia', 'il pescatore'] } },
    simboli: { title: 'I timbri della bottega', text: 'Sotto ogni statuina c\'è un timbro. In fila, i timbri dicono una parola.', p: { lead: 'I timbri sono sullo schermo.', words: ['GROTTA', 'COMETA', 'PASTORE', 'ANGELO', 'BOTTEGA', 'SUGHERO'] } },
    mappa: { title: 'La pianta del vicolo', text: 'La pianta di San Gregorio Armeno è una griglia di lettere. Le mosse sono incise sul retro delle statuine.', p: { lead: 'La pianta è sullo schermo.', words: ['BUE', 'GROTTA', 'COMETA', 'ANGELO', 'PECORA', 'STALLA', 'SUGHERO'] } },
    bilancia: { title: 'Le cassette di sughero', text: 'Il sughero per le grotte arriva in cassette colorate, tutte da pesare.', p: { lead: 'Sul bancone c\'è la bilancia del maestro.', box: 'cassetta', boxes: 'le cassette di sughero sono:', unit: 'chili' } },
  },
  treno: {
    posti: { title: 'Lo scompartimento', text: 'I passeggeri dello scompartimento hanno visto il controllore. Ognuno ricorda dove era seduto qualcuno.', p: { lead: 'La porta dello scompartimento chiede un nome.', where: 'sul sedile lungo', people: ['la signora col cane', 'lo studente', 'il signore col cappello', 'la suora', 'il ciclista'] } },
    simboli: { title: 'I segnali sui binari', text: 'Dal finestrino vedete cartelli con dei simboli strani, uno dopo l\'altro.', p: { lead: 'I cartelli sono sullo schermo.', words: ['FRENO', 'BINARIO', 'CABINA', 'VAGONE', 'GALLERIA', 'STAZIONE'] } },
    mappa: { title: 'Il quadro degli scambi', text: 'Il quadro degli scambi è una griglia di lettere. Il macchinista ha lasciato le mosse.', p: { lead: 'Il quadro degli scambi è sullo schermo.', words: ['FRENO', 'TRENO', 'VAGONE', 'CABINA', 'BINARIO', 'RITARDO'] } },
    bilancia: { title: 'Le valigie smarrite', text: 'Nel deposito bagagli le valigie vanno pesate per sapere quale è vostra.', p: { lead: 'Sul bancone del deposito c\'è una bilancia.', box: 'valigia', boxes: 'le valigie sono:', unit: 'chili' } },
  },
  museo: {
    posti: { title: 'La sala dei busti', text: 'Nella sala ci sono i busti di marmo di chi lavora al museo. I cartellini sono caduti.', p: { lead: 'La vetrina chiede un nome.', where: 'sulla mensola', people: ['il custode', 'la guida', 'il restauratore', 'la turista', 'il pittore'] } },
    simboli: { title: 'I geroglifici', text: 'Nella sala egizia una parete è piena di simboli. Qualcuno ha lasciato pezzi di traduzione.', p: { lead: 'La parete è sullo schermo.', words: ['MUMMIA', 'STATUA', 'FOSSILE', 'CORONA', 'ANFORA', 'TESORO'] } },
    mappa: { title: 'La pianta del museo', text: 'La pianta del museo è una griglia di lettere. Il percorso della visita è scritto a pezzi sui biglietti.', p: { lead: 'La pianta è sullo schermo.', words: ['ARTE', 'STATUA', 'MUMMIA', 'CORONA', 'ANFORA', 'FOSSILE', 'CUSTODE'] } },
    bilancia: { title: 'Le casse del deposito', text: 'Nel deposito le casse delle opere hanno un colore e un peso.', p: { lead: 'Sul muro del deposito c\'è il registro dei pesi.', box: 'cassa', boxes: 'le casse sono:', unit: 'chili' } },
  },
  faro: {
    posti: { title: 'La foto sulla mensola', text: 'C\'è una foto degli abitanti dell\'isola davanti al faro. Ognuno si ricorda dove stava.', p: { lead: 'La cornice ha un lucchetto con le lettere.', where: 'sul muretto', people: ['il pescatore', 'la guardiana', 'il mozzo', 'il capitano', 'la cuoca'] } },
    simboli: { title: 'Le bandiere', text: 'Sull\'albero di una barca sventolano bandiere con dei simboli. Ognuna è una lettera.', p: { lead: 'Le bandiere sono sullo schermo.', words: ['ANCORA', 'MAREA', 'SCOGLIO', 'TIMONE', 'ONDA', 'BUSSOLA'] } },
    mappa: { title: 'La carta del tesoro', text: 'Nel baule c\'è una carta dell\'isola fatta a griglia. Le mosse sono scritte su pezzi di vela.', p: { lead: 'La carta è sullo schermo.', words: ['ONDA', 'FARO', 'MAREA', 'ANCORA', 'TIMONE', 'SCOGLIO', 'BUSSOLA'] } },
    bilancia: { title: 'Le taniche', text: 'Per accendere il generatore serve la tanica giusta. Le taniche sono colorate.', p: { lead: 'Sul ripostiglio c\'è un foglio con i pesi.', box: 'tanica', boxes: 'le taniche sono:', unit: 'chili' } },
  },
  villa: {
    posti: { title: 'La cena di famiglia', text: 'L\'ultima cena con lo zio. I parenti ricordano ognuno un pezzo di chi sedeva dove.', p: { lead: 'Il quadro della cena chiede un nome.', where: 'dal lato lungo del tavolo', people: ['cugino Arturo', 'zia Concetta', 'il maggiordomo', 'la cuoca', 'nipote Lia'] } },
    simboli: { title: 'Il codice dello zio', text: 'Lo zio scriveva gli appunti con dei simboli. La chiave è sparsa nei suoi cassetti.', p: { lead: 'L\'appunto è sullo schermo.', words: ['NOTAIO', 'TESORO', 'VILLA', 'EREDE', 'CANTINA', 'SOFFITTA'] } },
    mappa: { title: 'Il giardino', text: 'La pianta del giardino è una griglia di lettere. Lo zio ha lasciato le mosse per trovare la chiave.', p: { lead: 'La pianta del giardino è sullo schermo.', words: ['ZIO', 'VILLA', 'EREDE', 'CHIAVE', 'NOTAIO', 'TESORO', 'CANTINA'] } },
    bilancia: { title: 'Le casse di vino', text: 'In cantina le casse di vino hanno un colore. Lo zio le pesava tutte.', p: { lead: 'Sul registro della cantina c\'è scritto.', box: 'cassa', boxes: 'le casse di vino sono:', unit: 'chili' } },
  },
  sottomarino: {
    posti: { title: 'Le brande', text: 'L\'equipaggio dorme in fila sulle brande. Ognuno si ricorda chi aveva vicino.', p: { lead: 'L\'armadietto chiede un nome.', where: 'nella cabina', people: ['il cuoco', 'il nostromo', 'la radiotelegrafista', 'il mozzo', 'il medico'] } },
    simboli: { title: 'Il pannello', text: 'Il pannello dei comandi ha i tasti con dei simboli invece delle scritte.', p: { lead: 'Il pannello è sullo schermo.', words: ['SONAR', 'ELICA', 'RADAR', 'BOMBOLA', 'OSSIGENO', 'MEDUSA'] } },
    mappa: { title: 'La carta dei fondali', text: 'La carta dei fondali è una griglia di lettere. La rotta è divisa tra di voi.', p: { lead: 'La carta è sullo schermo.', words: ['ELICA', 'SONAR', 'RADAR', 'POLIPO', 'MEDUSA', 'BOMBOLA'] } },
    bilancia: { title: 'Le zavorre', text: 'Per tornare a galla bisogna sganciare la zavorra giusta.', p: { lead: 'Accanto alle zavorre c\'è una tabella.', box: 'zavorra', boxes: 'le zavorre sono:', unit: 'chili' } },
  },
  pizzeria: {
    posti: { title: 'Il bancone', text: 'Chi era al bancone quando Don Ciro ha chiuso? Il personale si ricorda a pezzi.', p: { lead: 'La cassa vuole un nome.', where: 'dietro al bancone', people: ['Gennaro', 'Carmela', 'Totò', 'Nunzia', 'Pasquale'] } },
    simboli: { title: 'Le comande in codice', text: 'Don Ciro scrive le comande con dei simboli suoi. Il personale conosce pezzi della chiave.', p: { lead: 'La comanda è sullo schermo.', words: ['FORNO', 'FARINA', 'LIEVITO', 'BASILICO', 'IMPASTO', 'ORIGANO'] } },
    mappa: { title: 'La tovaglia a quadri', text: 'Sulla tovaglia a quadri ci sono lettere scritte col pomodoro. Le mosse sono sui tovaglioli.', p: { lead: 'La tovaglia è sullo schermo.', words: ['OLIO', 'FORNO', 'PIZZA', 'FARINA', 'LIEVITO', 'IMPASTO'] } },
    bilancia: { title: 'Le ceste della farina', text: 'La farina sta in ceste colorate. Don Ciro le pesa a occhio, ma ha lasciato appunti.', p: { lead: 'Accanto all\'impastatrice c\'è un foglio.', box: 'cesta', boxes: 'le ceste di farina sono:', unit: 'chili' } },
  },
  scienziato: {
    posti: { title: 'Il bancone degli esperimenti', text: 'Gli assistenti dello scienziato stanno in fila sul bancone. Nessuno ricorda bene, tutti ricordano un po\'.', p: { lead: 'La porta del laboratorio chiede un nome.', where: 'sul bancone', people: ['il robot', 'il criceto', 'l\'assistente', 'il pappagallo', 'la gatta'] } },
    simboli: { title: 'La formula segreta', text: 'Sulla lavagna c\'è una parola scritta in simboli. La chiave è sparsa tra gli appunti.', p: { lead: 'La lavagna è sullo schermo.', words: ['ATOMO', 'ROBOT', 'ENERGIA', 'PLASMA', 'FORMULA', 'MAGNETE'] } },
    mappa: { title: 'Il circuito', text: 'La scheda elettronica è una griglia di lettere. La corrente segue le mosse scritte sui fili.', p: { lead: 'La scheda è sullo schermo.', words: ['ATOMO', 'ROBOT', 'PLASMA', 'FORMULA', 'ENERGIA', 'MAGNETE'] } },
    bilancia: { title: 'Le ampolle', text: 'Le ampolle colorate vanno pesate prima di mescolarle. Sbagliare non è consigliato.', p: { lead: 'Sul bancone c\'è una bilancia di precisione.', box: 'boccetta', boxes: 'le boccette sono:', unit: 'grammi' } },
  },
};

// Dove si aggancia ogni enigma nuovo: allo slot di genere simile (prima scelta che c'è nella storia).
const HOOK = {
  posti: ['indovinello'],
  simboli: ['cesare', 'nascosta', 'ordine'],
  mappa: ['anagramma', 'nascosta', 'ordine'],
  bilancia: ['conti', 'cifre'],
};

for (const st of STORIE) {
  const more = MORE[st.id] || {};
  const extra = EXTRA[st.id] || {};
  const slots = st.puzzles;
  const all = (sl) => [sl, ...(sl.alt || [])];
  // parole e indovinelli in più, senza doppioni
  for (const sl of slots) {
    for (const d of all(sl)) {
      if (d.type === 'anagramma' && more.anagramma) d.p.words = [...d.p.words, ...more.anagramma.filter((x) => !d.p.words.some((y) => y.w === x.w))];
      if (d.type === 'cesare' && more.cesare) d.p.words = [...new Set([...d.p.words, ...more.cesare])];
      if (d.type === 'griglia' && more.griglia) d.p.words = [...new Set([...d.p.words, ...more.griglia])];
      if (d.type === 'nascosta' && more.nascosta) d.p.words = [...new Set([...d.p.words, ...more.nascosta])];
      if (d.type === 'indovinello' && more.riddles) d.p.riddles = [...d.p.riddles, ...more.riddles.map((k) => RIDDLES2[k]).filter((x) => x && !d.p.riddles.includes(x))];
    }
  }
  // gli enigmi nuovi come alternative (il finale non si tocca)
  const taken = new Set();
  for (const [type, def] of Object.entries(extra)) {
    const slot = HOOK[type].map((t) => slots.find((sl, k) => k < slots.length - 1 && sl.type === t && !taken.has(sl))).find(Boolean);
    if (!slot) continue;
    taken.add(slot);
    slot.alt = [...(slot.alt || []), { type, ...def }];
  }
}
