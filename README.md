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

Di base i telefoni si collegano direttamente tra loro (PeerJS). Sulla stessa Wi-Fi funziona quasi sempre. Con reti diverse, per esempio qualcuno sui dati mobili, a volte il collegamento non passa.

Per farlo funzionare su qualsiasi rete si attiva il passaggio via server, gratuito:

1. Crea un progetto su supabase.com (piano Free).
2. In Project Settings > API copia "Project URL" e la chiave "anon public".
3. Incollali in `js/config.js` e carica il file su GitHub.

Da quel momento tutti i messaggi passano da Supabase Realtime. In alto sul tavolo compare "via server".

## Contenuti

I testi stanno in `js/content/`: parole, domande, fatti veri, scale, carte di Vietato, domande di Chi di noi, carte di Obbligo o verità. Basta aggiungere righe. Per Bugiardi verificate ogni fatto prima di aggiungerlo.

## Aggiungere un gioco

Ogni gioco è un file in `js/games/` con la stessa forma (`setup`, `action`, `host`, `view`, `board`, `phone`, e `tick` se ha un timer). Lo si registra nella lista `GAMES` in `js/app.js` e gli si dà un colore in `style.css`.

## Provarlo sul computer senza telefoni

Avvia un server locale nella cartella (per esempio `python3 -m http.server`) e apri:

- `http://localhost:8000/?host=PROV&net=local` per il tavolo
- `http://localhost:8000/?r=PROV&net=local&slot=1`, `...&slot=2`, eccetera, in altre schede per i giocatori

Con `net=supamock` al posto di `net=local` si prova il passaggio via server senza un vero server.
