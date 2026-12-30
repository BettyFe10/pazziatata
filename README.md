# Pazziatata

Giochi di gruppo da fare nella stessa stanza. Un telefono (o una TV, o un portatile) fa da tavolo, gli altri entrano inquadrando il QR e ognuno gioca dal suo telefono.

Anche in due: Tombola (con la smorfia napoletana), La laurea (quiz a sei materie), Botta e risposta, Perfido, Cinque (cartella di carte napoletane), Sette e mezzo, Asso che fugge, Briscola, Fuga (escape room), Storie al buio, Nomi cose città, Obbligo o verità, Sincronia, Codice segreto, Battaglia navale, Onda (tutti insieme, contro il record).

In tanti, fino a 20: Lupi (dai 5 giocatori, con Stregone e Prostituta, che in famiglia diventa Ospite segreto), Maledizione (si lanciano i dadi di ingredienti e si bruciano per pescare e lanciare maledizioni, tabellone a 11 o a 8 punti), Impostore, Mimo, Patata bollente, Doppia Domanda, Bugiardi, Onda a squadre, Vietato, Chi di noi, Due verità e una bugia.

Le storie di Storie al buio sono scritte apposta per questo progetto. Cinque è un gioco nostro: si ispira alle tombole di carte delle feste napoletane, con nome e regole propri. Le carte napoletane sono disegnate da zero per questo progetto. Lupi riprende il classico gioco di ruoli da salotto, con nome, testi e varianti propri. Maledizione segue la meccanica di un gioco di dadi e maledizioni noto, con carte e testi scritti da zero.

Si può aggiungere alla schermata Home del telefono: ha la sua icona e si apre come un'app.

Atmosfere: Classica, Natale, Capodanno e Festa in casa. Si sceglie dal telefono madre nella sala e cambia colori, decorazioni e la festa di fine gioco anche sui telefoni dei giocatori. A dicembre parte da sola quella del periodo.

Nei giochi a segreti (carte di Maledizione, codice, flotta) il segreto di ognuno sta solo sul tavolo e sul suo telefono: agli altri telefoni non arriva mai.

## Fuga, l'escape room

Dieci storie (tre di Natale), ognuna in tre livelli:

| Livello | Enigmi | Tempo | Aiuti |
|---|---|---|---|
| Facile | 4 | 20 minuti | 3 |
| Medio | 6 | 35 minuti | 2 |
| Difficile | 8 | 50 minuti | 1 |

- Gli indizi di ogni enigma sono divisi tra i telefoni della squadra: bisogna parlarsi.
- Numeri, codici, parole e ordine degli enigmi cambiano a ogni partita, quindi le storie si possono rigiocare.
- 16 tipi di enigma. Quattro sono fatti apposta per giocare insieme: chi siede dove (ogni frase serve), parola in simboli con la chiave divisa, mappa con le mosse sparse tra i telefoni, bilancia con i pesi in catena. Il finale del Difficile cambia ricetta: somma, differenza o cifre prese da codici diversi.
- Risposta giusta: timbro verde su tutti i telefoni della squadra e "Aperto!" sulla TV. Sbagliata: scossone e bordi rossi.
- Si gioca tutti insieme contro il tempo, oppure in due squadre in gara sulla stessa storia.
- Non serve preparare niente. Per il Difficile conviene avere carta e penna.
- Le risposte non arrivano mai sui telefoni dei giocatori: le conosce solo il telefono madre.

Gli enigmi sono generati e verificati da `test/escape-check.mjs`: per ogni storia e livello genera centinaia di partite e risolve ogni enigma usando solo gli indizi, come farebbero i giocatori.

## Come si gioca

- Chi tiene il telefono madre apre il sito e preme "Apri una stanza".
- Gli altri inquadrano il QR, scrivono il nome ed entrano.
- Se anche chi tiene il telefono madre vuole giocare, scrive il suo nome in sala: durante il gioco "Il mio telefono" apre la sua parte segreta.
- Se un telefono si spegne o perde la rete, basta riaprire la pagina: rientra nello stesso posto.

Il sito segue il tema del telefono: colori pieni con il tema chiaro, fondo scuro con il tema scuro.

## Rete

I telefoni si parlano attraverso Firebase Realtime Database, quindi funziona su qualsiasi rete: Wi-Fi diverse, dati mobili. Il piano gratuito (Spark) basta e non chiede una carta: se un limite venisse superato, il database si fermerebbe fino al mese dopo, senza costi.

Ogni telefono entra in Firebase con un'**identità anonima** (nessun dato personale, solo un numero a caso che resta sul telefono). Le regole la usano per fare in modo che solo il telefono madre legga le mosse dei giocatori, che ogni telefono legga solo i messaggi destinati a lui e che nessuno possa giocare a nome di un altro.

Per aprire una stanza serve la **chiave del gruppo**, scelta da voi e salvata dentro Firebase, dove nessuno la può leggere. La scrive solo il telefono madre, una volta, con i pallini come una password (l'occhio la mostra). Non finisce nel QR né sui telefoni dei giocatori: chi entra conosce solo il codice di 6 lettere della stanza, che smette di valere quando la stanza si chiude.

### Prima configurazione (una volta sola)

1. Su console.firebase.google.com crea un progetto (Google Analytics non serve).
2. Nel menu Build apri **Realtime Database** e crea il database: posizione Belgio (europe-west1), modalità bloccata.
3. Nella scheda **Regole** incolla il contenuto di `firebase-rules.json` e pubblica.
4. Nella scheda **Dati** crea il nodo della chiave del gruppo: `keys` > `la-vostra-chiave` con valore `true` (tipo booleano). Solo lettere minuscole, numeri e trattini.
5. In **Authentication** > Metodo di accesso attiva **Anonimo**.
6. In Impostazioni progetto > Le tue app aggiungi un'app **Web**. Copia i valori di `firebaseConfig` in `js/config.js`.

Per cambiare la chiave: cancella quella vecchia in `keys` e creane una nuova. Il telefono madre la richiederà alla prossima stanza.

### App Check (consigliato, dopo le prime partite)

Fa rispondere il database solo alle pagine pubblicate su questo indirizzo: chi copia il progetto su un altro sito viene rifiutato.

1. Registra un sito reCAPTCHA v3 per il dominio `bettyfe10.github.io`.
2. In Firebase, App Check > app Web > reCAPTCHA: incolla la chiave segreta.
3. Metti la chiave del sito in `APP_CHECK_SITE_KEY` dentro `js/config.js` e pubblica.
4. Dopo qualche partita, quando App Check mostra richieste verificate, attiva **Applica** per Realtime Database.

Se dopo aver attivato Applica le stanze non si aprono più ("Chiave non valida" con la chiave giusta), il problema è App Check: disattiva Applica e ricontrolla il dominio e le chiavi.

### Vuoi giocarci anche tu? Fatti la tua copia

Questa versione online è privata del nostro gruppo: senza la chiave del gruppo non si possono aprire stanze, e la chiave non è scritta da nessuna parte nel codice. Il controllo lo fa il database, non la pagina, quindi non si aggira modificando il sito.

Se vuoi Pazziatata per i tuoi amici, ci vogliono dieci minuti ed è gratis:

1. Fai un fork di questo repository su GitHub e attiva GitHub Pages sul tuo fork.
2. Crea un tuo progetto su Firebase, piano gratuito Spark (non serve la carta di credito). Attiva Realtime Database e, in Authentication, l'accesso anonimo.
3. Copia le regole di `firebase-rules.json` nel tuo database.
4. Scegli la chiave del tuo gruppo e aggiungila nel database, nel nodo `keys`, come spiegato sopra.
5. Metti i dati del tuo progetto in `js/config.js`.
6. In Google Cloud limita la chiave API al tuo indirizzo GitHub Pages.

La tua copia usa il tuo database e la tua chiave: non tocca la nostra, e noi non tocchiamo la tua.

## Contenuti

I testi stanno in `js/content/`: parole, domande, fatti veri, scale, carte di Vietato, domande di Chi di noi, carte di Obbligo o verità. Basta aggiungere righe. Per Bugiardi e La laurea verificate ogni fatto prima di aggiungerlo.

Obbligo o verità e Chi di noi hanno carte Audaci per adulti: si attivano solo da chi tiene il tavolo, dopo una conferma, e ogni obbligo che coinvolge un altro vale solo se l'altro dice sì.

Il carattere è Bricolage Grotesque (licenza SIL Open Font, in `fonts/`), servito dal sito stesso: nessuna richiesta a server esterni.

La mappa di Conquista viene dai confini delle province pubblicati da ISTAT (licenza CC BY), nella versione distribuita da openpolis/geojson-italy, uniti in 42 territori e semplificati.

## Aggiungere un gioco

Ogni gioco è un file in `js/games/` con la stessa forma (`setup`, `action`, `host`, `view`, `board`, `phone`, e `tick` se ha un timer). Lo si registra nella lista `GAMES` in `js/app.js` e gli si dà un colore in `style.css`. Con `duo: true` finisce nel gruppo "Anche in due".

## Pubblicare una versione nuova

Prima di ogni pubblicazione: `python3 tools/versione.py`. Alza il numero di versione, aggiorna `version.json` (con l'elenco dei file) e i `?v=` in `index.html`.

Ogni dispositivo controlla `version.json` all'avvio, ogni tre minuti e quando torna in primo piano. Se trova un numero più alto mostra "Versione N disponibile" con il tasto Aggiorna: riscarica tutti i file scavalcando la cache del browser (utile sulle TV, che la tengono a lungo) e ricarica la pagina. La partita è salvata sul dispositivo e riprende da dov'era. Non si aggiorna mai da solo.

In sala, in fondo alla pagina, ci sono il numero di versione e "Svuota la cache e ricarica", che fa la stessa cosa a mano.

## Provarlo sul computer senza telefoni

Avvia un server locale nella cartella (per esempio `python3 -m http.server`) e apri:

- `http://localhost:8000/?host=PROVAA&net=local&k=prova` per il tavolo
- `http://localhost:8000/?r=PROVAA&net=local&slot=1`, `...&slot=2`, eccetera, in altre schede per i giocatori

Prove automatiche: `node test/escape-check.mjs` risolve ogni enigma di Fuga, `node test/duo-fuzz.mjs` prova a rompere i giochi a due con mosse a caso e controlla che nessun segreto arrivi al telefono sbagliato.

Con `net=local` il database è finto e vive nel browser: non serve Firebase. La chiave `sbagliata` viene rifiutata, per provare l'errore.
