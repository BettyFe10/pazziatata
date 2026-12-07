// Configurazione Firebase di Pazziatata.
// Incollate qui i valori di "firebaseConfig" che la console Firebase mostra
// quando si aggiunge un'app Web (Impostazioni progetto > Le tue app).
// Questi valori non sono segreti: finiscono comunque nella pagina pubblicata.
// A proteggere il database sono le regole (firebase-rules.json), la chiave
// del gruppo e App Check.
//
// Chi copia questo progetto: create un vostro progetto Firebase e sostituite
// questi valori, altrimenti App Check rifiuterà le vostre richieste.
export const FIREBASE = {
  apiKey: 'AIzaSyDgbHL-0XYf9PA71IOh-pN-pqrkyc00Soo',
  authDomain: 'pazziatata-bf149.firebaseapp.com',
  databaseURL: 'https://pazziatata-bf149-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'pazziatata-bf149',
  storageBucket: 'pazziatata-bf149.firebasestorage.app',
  messagingSenderId: '478693073692',
  appId: '1:478693073692:web:9ddb03f457d7feca07d0d9',
};

// Chiave del sito reCAPTCHA v3 registrata in App Check. Vuota = App Check spento.
export const APP_CHECK_SITE_KEY = '';
