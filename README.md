# Pazziatata

Giochi di gruppo da fare nella stessa stanza. Un telefono (o una TV, o un portatile) fa da tavolo, gli altri entrano inquadrando il QR e ognuno gioca dal suo telefono.

Giochi inclusi: Impostore, Doppia Domanda, Bugiardi, Onda.

## Metterlo online con GitHub Pages

1. Crea un repository su GitHub e carica tutti i file di questa cartella così come sono.
2. Vai in Settings > Pages, scegli "Deploy from a branch", branch `main`, cartella `/ (root)`.
3. Dopo un paio di minuti il sito è su `https://<tuo-utente>.github.io/<nome-repo>/`.

Non c'è niente da compilare e nessun account da creare: i telefoni si collegano tra loro con WebRTC (libreria PeerJS, già inclusa in `vendor/`).

## Come si gioca

- Chi tiene il telefono madre apre il sito e preme "Apri una stanza".
- Gli altri inquadrano il QR, scrivono il nome ed entrano.
- Se anche chi tiene il telefono madre vuole giocare, scrive il suo nome in sala: durante il gioco "Il mio telefono" apre la sua parte segreta.
- Se un telefono si spegne o perde la rete, basta riaprire la pagina: rientra nello stesso posto.

Consiglio pratico: tutti sulla stessa Wi-Fi. Con alcuni operatori mobili WebRTC può non collegarsi.

## Aggiungere contenuti

I testi stanno in `js/content/`: parole, coppie di domande, fatti veri, scale per Onda. Basta aggiungere righe. Per Bugiardi verificate ogni fatto prima di aggiungerlo.

## Aggiungere un gioco

Ogni gioco è un file in `js/games/` con la stessa forma (`setup`, `action`, `host`, `view`, `board`, `phone`). Lo si registra nella lista `GAMES` in `js/app.js`.

## Provarlo sul computer senza telefoni

Avvia un server locale nella cartella (per esempio `python3 -m http.server`) e apri:

- `http://localhost:8000/?host=PROV&net=local` per il tavolo
- `http://localhost:8000/?r=PROV&net=local&slot=1`, `...&slot=2`, eccetera, in altre schede per i giocatori
