# Pazziatata

Giochi di gruppo da fare nella stessa stanza. Un telefono (o una TV, o un portatile) fa da tavolo, gli altri entrano inquadrando il QR e ognuno gioca dal suo telefono.

Giochi: Impostore, Doppia Domanda, Bugiardi, Onda, Vietato, Chi di noi, Obbligo o verità, Due verità e una bugia.

## Come si gioca

- Chi tiene il telefono madre apre il sito e preme "Apri una stanza".
- Gli altri inquadrano il QR, scrivono il nome ed entrano.
- Se anche chi tiene il telefono madre vuole giocare, scrive il suo nome in sala: durante il gioco "Il mio telefono" apre la sua parte segreta.
- Se un telefono si spegne o perde la rete, basta riaprire la pagina: rientra nello stesso posto.

Il sito segue il tema del telefono: colori pieni con il tema chiaro, fondo scuro con il tema scuro.

## Rete

I telefoni si parlano attraverso Firebase Realtime Database, quindi funziona su qualsiasi rete: Wi-Fi diverse, dati mobili. Il piano gratuito (Spark) basta e non chiede una carta: se un limite venisse superato, il database si fermerebbe fino al mese dopo, senza costi.

Per aprire una stanza serve la **chiave del gruppo**, scelta da voi e salvata dentro Firebase, dove nessuno la può leggere. La scrive solo il telefono madre, una volta, con i pallini come una password (l'occhio la mostra). Non finisce nel QR né sui telefoni dei giocatori: chi entra conosce solo il codice di 6 lettere della stanza, che smette di valere quando la stanza si chiude.

### Prima configurazione (una volta sola)

1. Su console.firebase.google.com crea un progetto (Google Analytics non serve).
2. Nel menu Build apri **Realtime Database** e crea il database: posizione Belgio (europe-west1), modalità bloccata.
3. Nella scheda **Regole** incolla il contenuto di `firebase-rules.json` e pubblica.
4. Nella scheda **Dati** crea il nodo della chiave del gruppo: `keys` > `la-vostra-chiave` con valore `true`. Solo lettere minuscole, numeri e trattini.
5. In Impostazioni progetto > Le tue app aggiungi un'app **Web**. Copia i valori di `firebaseConfig` in `js/config.js`.

Per cambiare la chiave: cancella quella vecchia in `keys` e creane una nuova. Il telefono madre la richiederà alla prossima stanza.

### App Check (consigliato, dopo le prime partite)

Fa rispondere il database solo alle pagine pubblicate su questo indirizzo: chi copia il progetto su un altro sito viene rifiutato.

1. Registra un sito reCAPTCHA v3 per il dominio `bettyfe10.github.io`.
2. In Firebase, App Check > app Web > reCAPTCHA: incolla la chiave segreta.
3. Metti la chiave del sito in `APP_CHECK_SITE_KEY` dentro `js/config.js` e pubblica.
4. Dopo qualche partita, quando App Check mostra richieste verificate, attiva **Applica** per Realtime Database.

Se dopo aver attivato Applica le stanze non si aprono più ("Chiave non valida" con la chiave giusta), il problema è App Check: disattiva Applica e ricontrolla il dominio e le chiavi.

### Chi copia questo progetto

Crea il tuo progetto Firebase seguendo i passaggi sopra e sostituisci i valori in `js/config.js`.

## Contenuti

I testi stanno in `js/content/`: parole, domande, fatti veri, scale, carte di Vietato, domande di Chi di noi, carte di Obbligo o verità. Basta aggiungere righe. Per Bugiardi verificate ogni fatto prima di aggiungerlo.

## Aggiungere un gioco

Ogni gioco è un file in `js/games/` con la stessa forma (`setup`, `action`, `host`, `view`, `board`, `phone`, e `tick` se ha un timer). Lo si registra nella lista `GAMES` in `js/app.js` e gli si dà un colore in `style.css`.

## Provarlo sul computer senza telefoni

Avvia un server locale nella cartella (per esempio `python3 -m http.server`) e apri:

- `http://localhost:8000/?host=PROVAA&net=local&k=prova` per il tavolo
- `http://localhost:8000/?r=PROVAA&net=local&slot=1`, `...&slot=2`, eccetera, in altre schede per i giocatori

Con `net=local` il database è finto e vive nel browser: non serve Firebase. La chiave `sbagliata` viene rifiutata, per provare l'errore.
