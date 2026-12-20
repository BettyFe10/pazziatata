// Le 40 carte del Mercante in fiera: 20 personaggi e 20 oggetti, disegnati per Pazziatata.
// Ogni carta ha una frase che il Mercante legge ad alta voce quando la mette all'asta o la gira.
// Disegni in un riquadro 100 x 140: figura al centro (circa 10..104), nome nella fascia in basso.

const K = '#2A1B16'; // il tratto, uguale per tutte
const SK = '#F2C29B'; // pelle
const SK2 = '#D9A27A';
const S = `stroke="${K}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;

// pezzi riusati
const occhi = (x, y, d = 7) => `<circle cx="${x - d}" cy="${y}" r="1.9" fill="${K}"/><circle cx="${x + d}" cy="${y}" r="1.9" fill="${K}"/>`;
const guance = (x, y, d = 11) => `<circle cx="${x - d}" cy="${y}" r="3" fill="#F08C84" opacity=".55"/><circle cx="${x + d}" cy="${y}" r="3" fill="#F08C84" opacity=".55"/>`;
const sorriso = (x, y, w = 6) => `<path d="M${x - w} ${y} Q${x} ${y + w * 0.9} ${x + w} ${y}" fill="none" ${S}/>`;
const testa = (x, y, r = 15, pelle = SK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${pelle}" ${S}/>`;
const busto = (x, y, w, h, c) => `<path d="M${x - w / 2} ${y + h} Q${x - w / 2} ${y} ${x} ${y} Q${x + w / 2} ${y} ${x + w / 2} ${y + h} Z" fill="${c}" ${S}/>`;
const viso = (x, y, opt = {}) => testa(x, y, opt.r || 15, opt.pelle) + occhi(x, y - 1, opt.d || 6) + guance(x, y + 4, opt.g || 9) + (opt.bocca === false ? '' : sorriso(x, y + 5, opt.w || 5));

export const CARTE = [
  // ---------------- personaggi ----------------
  { id: 'pizzaiolo', nome: "'O pizzaiolo", bg: '#F6B73C', frase: "Chi si piglia 'o pizzaiolo? Impasta, inforna e ve la porta pure a casa!",
    art: busto(50, 70, 56, 36, '#FFFFFF') + viso(50, 52) + `<path d="M36 40 Q34 24 44 26 Q50 18 56 26 Q66 24 64 40 Z" fill="#FFFFFF" ${S}/><path d="M36 40 H64" ${S}/><path d="M42 61 Q50 66 58 61" fill="none" ${S}/><path d="M44 59 Q47 56 50 59 Q53 56 56 59" fill="${K}" ${S}/>`
      + `<ellipse cx="74" cy="86" rx="20" ry="7" fill="#F4D7A1" ${S}/><circle cx="68" cy="85" r="3" fill="#D8402F"/><circle cx="78" cy="87" r="3" fill="#D8402F"/><circle cx="74" cy="83" r="2" fill="#3E8E41"/><path d="M58 92 L40 100" ${S}/>` },
  { id: 'suocera', nome: "'A suocera", bg: '#9C7BD6', frase: "'A suocera! Chi la vuole? Ve la do a metà prezzo, e se la tenete un mese vi do pure 'o resto!",
    art: busto(50, 72, 58, 34, '#5B3A8E') + `<circle cx="50" cy="30" r="10" fill="#9AA0A6" ${S}/>` + testa(50, 50, 16) + `<path d="M40 44 L46 46 M60 44 L54 46" ${S}/>` + occhi(50, 49, 6) + `<path d="M44 59 Q50 55 56 59" fill="none" ${S}/>` + `<path d="M34 44 Q34 32 50 32 Q66 32 66 44" fill="none" stroke="#9AA0A6" stroke-width="6"/>`
      + `<path d="M72 60 L86 46" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><path d="M80 40 Q92 44 86 54 Q78 52 80 40 Z" fill="#7A5230" ${S}/>` },
  { id: 'parcheggiatore', nome: "'O parcheggiatore", bg: '#7EC8E3', frase: "'O parcheggiatore abusivo! Non ha la licenza, ma vi trova 'o posto pure dentro 'a chiesa!",
    art: busto(50, 70, 56, 36, '#F5A623') + `<path d="M36 72 L64 106 M64 72 L36 106" stroke="#E3E3E3" stroke-width="4"/>` + viso(50, 52, { bocca: false }) + `<path d="M45 58 Q50 62 55 58" fill="none" ${S}/><path d="M34 42 Q50 26 66 42 Z" fill="#2F5D8C" ${S}/><path d="M30 42 H62" ${S}/>`
      + `<path d="M70 70 L84 56 M84 56 l-4 0 M84 56 l0 4" ${S}/><circle cx="20" cy="88" r="7" fill="#C9A227" ${S}/><text x="20" y="91" font-size="8" text-anchor="middle" fill="${K}" font-family="sans-serif" font-weight="700">1€</text>` },
  { id: 'pulcinella', nome: 'Pulcinella', bg: '#E7E2D7', frase: "Pulcinella! Ride, chiagne e nun paga maie. Chi s'o piglia?",
    art: busto(50, 70, 62, 36, '#FFFFFF') + `<path d="M38 22 Q50 -2 62 22 L60 42 H40 Z" fill="#FFFFFF" ${S}/>` + testa(50, 52, 15) + `<path d="M36 46 Q50 38 64 46 L62 56 Q50 52 38 56 Z" fill="#1B1714" ${S}/><circle cx="44" cy="50" r="2" fill="#FFF"/><circle cx="56" cy="50" r="2" fill="#FFF"/><path d="M50 50 Q56 58 50 60" fill="#1B1714"/>` + sorriso(50, 61, 6)
      + `<path d="M44 74 L50 80 L56 74" fill="none" ${S}/><circle cx="50" cy="86" r="2" fill="${K}"/><circle cx="50" cy="96" r="2" fill="${K}"/>` },
  { id: 'munaciello', nome: "'O munaciello", bg: '#4A6FA5', frase: "'O munaciello! Se vi vuole bene vi lascia 'e soldi sotto 'o cuscino, se no vi nasconde 'e chiavi!",
    art: `<path d="M30 104 Q32 60 50 60 Q68 60 70 104 Z" fill="#8B5E3C" ${S}/>` + `<path d="M34 56 Q50 18 66 56 Z" fill="#8B5E3C" ${S}/>` + viso(50, 56, { r: 12, d: 5, g: 7, w: 4 }) + `<path d="M44 104 V88 M56 104 V88" ${S}/>`
      + `<circle cx="78" cy="88" r="5" fill="#E3B23C" ${S}/><circle cx="84" cy="96" r="5" fill="#E3B23C" ${S}/><circle cx="73" cy="97" r="5" fill="#E3B23C" ${S}/>` },
  { id: 'nonna', nome: "'A nonna", bg: '#F3A6A6', frase: "'A nonna! Cucina pe' trenta, vi chiede si avete mangiato e vi mette 'o maglione pure ad agosto!",
    art: busto(50, 72, 58, 34, '#C94F4F') + `<circle cx="42" cy="80" r="2.2" fill="#FFF"/><circle cx="46" cy="83" r="2.2" fill="#FFF"/><circle cx="50" cy="84" r="2.2" fill="#FFF"/><circle cx="54" cy="83" r="2.2" fill="#FFF"/><circle cx="58" cy="80" r="2.2" fill="#FFF"/>` + `<circle cx="50" cy="32" r="9" fill="#D7D7D7" ${S}/>` + viso(50, 52) + `<circle cx="43" cy="51" r="5" fill="none" ${S}/><circle cx="57" cy="51" r="5" fill="none" ${S}/><path d="M48 51 H52" ${S}/>`
      + `<path d="M70 96 Q72 80 86 82 Q90 96 80 100 Z" fill="#E9E9E9" ${S}/><path d="M84 82 L92 70" stroke="#C9A227" stroke-width="3" stroke-linecap="round"/>` },
  { id: 'pescatore', nome: "'O pescatore", bg: '#5CB8B2', frase: "'O pescatore 'e Mergellina! Si alza alle quattro e torna cu' na sardina. Ma che sardina!",
    art: busto(50, 70, 56, 36, '#F2C14E') + viso(50, 52) + `<path d="M30 44 Q50 30 70 44 L66 48 Q50 40 34 48 Z" fill="#F2C14E" ${S}/>` + `<path d="M42 62 Q50 70 58 62" fill="#7A5230" opacity=".7"/>`
      + `<path d="M72 102 L88 26" ${S}/><path d="M88 26 Q94 44 92 62" fill="none" stroke="${K}" stroke-width="1.2"/><path d="M84 66 Q92 60 100 66 Q92 72 84 66 Z M84 66 l-4 -4 M84 66 l-4 4" fill="#9FB7C9" ${S}/>` },
  { id: 'prete', nome: "'O prevete", bg: '#B5B5B5', frase: "'O prevete! Benedice 'a casa, si piglia 'o caffè e pure 'a sfogliatella. Chi offre?",
    art: busto(50, 70, 58, 36, '#1F1F24') + `<rect x="46" y="70" width="8" height="6" fill="#FFFFFF" ${S}/>` + viso(50, 52) + `<path d="M34 42 H66 M38 42 Q38 30 50 30 Q62 30 62 42" fill="#1F1F24" ${S}/>`
      + `<path d="M76 70 V100 M68 80 H84" stroke="#C9A227" stroke-width="4" stroke-linecap="round"/>` },
  { id: 'scugnizzo', nome: "'O scugnizzo", bg: '#8FC26A', frase: "'O scugnizzo! Piccolo, furbo e veloce: ve vende 'o Vesuvio e vi fa pure 'o sconto!",
    art: busto(50, 74, 50, 32, '#E85D4A') + `<path d="M40 74 L40 104 M60 74 L60 104" stroke="#2F5D8C" stroke-width="5"/>` + viso(50, 56, { r: 14 }) + `<path d="M34 50 Q36 36 50 38 Q66 36 66 48 L72 50 L66 52" fill="#3B2A20" ${S}/>`
      + `<circle cx="78" cy="94" r="9" fill="#FFFFFF" ${S}/><path d="M72 90 L84 98 M78 85 V103" stroke="${K}" stroke-width="1.4"/>` },
  { id: 'neomelodico', nome: "'O neomelodico", bg: '#E05A9C', frase: "'O neomelodico! Canta 'e matrimoni, 'e battesimi e pure sotto 'a finestra vostra alle tre di notte!",
    art: busto(50, 70, 58, 36, '#1B1714') + `<path d="M44 70 L50 84 L56 70" fill="#FFFFFF" ${S}/>` + viso(50, 52, { bocca: false }) + `<ellipse cx="50" cy="59" rx="4" ry="5" fill="${K}"/><path d="M34 46 Q36 30 50 32 Q66 30 66 46 Q60 38 50 40 Q40 38 34 46 Z" fill="#1B1714" ${S}/>`
      + `<rect x="70" y="56" width="6" height="18" rx="3" fill="#B0B0B0" ${S}/><circle cx="73" cy="54" r="6" fill="#4A4A4A" ${S}/><path d="M84 40 Q90 44 84 48 M88 34 Q98 42 88 52" fill="none" ${S}/>` },
  { id: 'vigile', nome: "'O vigile", bg: '#F7F7F2', frase: "'O vigile! Fischia, fa 'e multe e poi si piglia 'o caffè al bar sotto 'a macchina in doppia fila!",
    art: busto(50, 70, 56, 36, '#22313F') + viso(50, 54) + `<path d="M32 42 Q50 24 68 42 Z" fill="#FFFFFF" ${S}/><path d="M30 42 H70 L66 47 H34 Z" fill="#22313F" ${S}/><circle cx="50" cy="36" r="2.5" fill="#C9A227"/>`
      + `<rect x="68" y="66" width="12" height="6" rx="3" fill="#C9A227" ${S}/><path d="M86 62 L92 58 M86 69 H94 M86 76 L92 80" ${S}/>` },
  { id: 'cartomante', nome: "'A cartomante", bg: '#3A2E6B', frase: "'A cartomante! Vi legge 'o futuro: vedo... un viaggio... e una bolletta. Chi la compra?",
    art: busto(50, 72, 60, 34, '#B03A6F') + viso(50, 52) + `<path d="M32 48 Q34 28 50 28 Q66 28 68 48 Q60 40 50 40 Q40 40 32 48 Z" fill="#E3B23C" ${S}/><circle cx="34" cy="60" r="3" fill="#E3B23C" ${S}/><circle cx="66" cy="60" r="3" fill="#E3B23C" ${S}/>`
      + `<circle cx="50" cy="96" r="12" fill="#A8D8EA" ${S}/><path d="M44 92 Q47 88 52 90" fill="none" stroke="#FFF" stroke-width="2"/><path d="M38 106 H62" ${S}/>` },
  { id: 'tifoso', nome: "'O tifoso", bg: '#3C8DD9', frase: "'O tifoso! Ha visto tutte 'e partite, sa tutte 'e formazioni e non si ricorda 'o compleanno d'a mugliera!",
    art: busto(50, 70, 58, 36, '#7FC6F2') + `<path d="M34 64 L66 64 L64 72 L36 72 Z" fill="#FFFFFF" ${S}/>` + viso(50, 50, { bocca: false }) + `<ellipse cx="50" cy="58" rx="6" ry="4" fill="${K}"/>` + `<path d="M36 40 Q50 26 64 40" fill="none" ${S}/>`
      + `<path d="M74 40 L74 80" ${S}/><path d="M74 40 L96 46 L74 54 Z" fill="#7FC6F2" ${S}/>` },
  { id: 'sposa', nome: "'A sposa", bg: '#F7D6E0', frase: "'A sposa! Trecento invitati, sei portate, e 'o neomelodico. Chi offre pe' 'a sposa?",
    art: `<path d="M26 106 Q34 66 50 66 Q66 66 74 106 Z" fill="#FFFFFF" ${S}/>` + `<path d="M30 40 Q50 18 70 40 L80 100 Q50 92 20 100 Z" fill="#FFFFFF" opacity=".75" ${S}/>` + viso(50, 52) + `<path d="M36 40 Q50 30 64 40" fill="none" stroke="#E3B23C" stroke-width="3"/>`
      + `<circle cx="50" cy="82" r="6" fill="#F08C84" ${S}/><circle cx="44" cy="86" r="5" fill="#F7D6E0" ${S}/><circle cx="56" cy="86" r="5" fill="#F7D6E0" ${S}/>` },
  { id: 'befana', nome: "'A Befana", bg: '#6B4E9B', frase: "'A Befana! Vola cu' 'a scopa, porta 'o carbone e non si lava 'a faccia dal 1950!",
    art: busto(50, 72, 54, 34, '#3E2C5E') + viso(50, 54, { pelle: '#E6C3A0' }) + `<path d="M50 56 L46 62 L52 62" fill="none" ${S}/><path d="M26 46 L74 46 L66 42 L54 12 L44 42 Z" fill="#1B1714" ${S}/>`
      + `<path d="M14 100 L86 78" stroke="#7A5230" stroke-width="3.5" stroke-linecap="round"/><path d="M86 78 L98 70 M86 78 L98 78 M86 78 L96 86" ${S}/>` },
  { id: 'fruttivendolo', nome: "'O fruttaiuolo", bg: '#F28C38', frase: "'O fruttaiuolo! Strilla 'e prezzi da un chilometro: pummarole, pummarole, chi vuo' 'e pummarole!",
    art: busto(50, 70, 56, 36, '#3E8E41') + viso(50, 52, { bocca: false }) + `<ellipse cx="50" cy="59" rx="5" ry="4" fill="${K}"/><path d="M36 42 Q50 32 64 42 L66 46 H34 Z" fill="#6D4C3D" ${S}/>`
      + `<path d="M22 86 H78 L72 104 H28 Z" fill="#B07A4A" ${S}/><circle cx="36" cy="84" r="6" fill="#D8402F" ${S}/><circle cx="50" cy="82" r="6" fill="#F2C14E" ${S}/><circle cx="64" cy="84" r="6" fill="#8FC26A" ${S}/>` },
  { id: 'postino', nome: "'O postino", bg: '#E9C46A', frase: "'O postino! Porta 'e lettere d'ammore? No, porta 'e multe e 'a cartella esattoriale!",
    art: busto(50, 70, 56, 36, '#2A6F97') + viso(50, 52) + `<path d="M34 42 Q50 30 66 42 H34 Z" fill="#2A6F97" ${S}/><path d="M32 42 H68" ${S}/>`
      + `<rect x="58" y="80" width="30" height="22" rx="3" fill="#F2E8CF" ${S}/><path d="M58 82 L73 92 L88 82" fill="none" ${S}/><rect x="80" y="84" width="5" height="6" fill="#D8402F"/>` },
  { id: 'cameriere', nome: "'O cameriere", bg: '#D9D2C5', frase: "'O cameriere! Sì, vengo subito! E sono quaranta minuti che dice vengo subito!",
    art: busto(50, 70, 56, 36, '#1B1714') + `<path d="M44 70 L50 90 L56 70 Z" fill="#FFFFFF" ${S}/><path d="M45 72 L50 75 L55 72 L50 78 Z" fill="${K}"/>` + viso(50, 52) + `<path d="M36 44 Q38 34 50 34 Q62 34 64 44" fill="#3B2A20" ${S}/>`
      + `<ellipse cx="78" cy="62" rx="16" ry="3.5" fill="#C9C9C9" ${S}/><path d="M72 58 L74 46 H82 L84 58" fill="#F6B73C" ${S}/><path d="M78 66 L72 82" ${S}/>` },
  { id: 'bagnino', nome: "'O bagnino", bg: '#56B4E9', frase: "'O bagnino! Fischia a tutti, salva a nessuno e d'inverno fa 'o maestro 'e sci!",
    art: busto(50, 72, 56, 34, '#D8402F') + `<text x="50" y="94" font-size="9" text-anchor="middle" fill="#FFF" font-family="sans-serif" font-weight="800">SALVA</text>` + viso(50, 54, { pelle: SK2 }) + `<rect x="38" y="48" width="10" height="6" rx="2" fill="${K}"/><rect x="52" y="48" width="10" height="6" rx="2" fill="${K}"/><path d="M48 51 H52" ${S}/>`
      + `<circle cx="80" cy="56" r="10" fill="none" stroke="#FFFFFF" stroke-width="6"/><circle cx="80" cy="56" r="10" fill="none" stroke="#D8402F" stroke-width="6" stroke-dasharray="7 8"/><circle cx="80" cy="56" r="13" fill="none" ${S}/><circle cx="80" cy="56" r="7" fill="none" ${S}/>` },
  { id: 'portinaia', nome: "'A portinaia", bg: '#C6A15B', frase: "'A portinaia! Sape tutto 'e tutti: chi esce, chi trase e chi non ha pagato 'o condominio!",
    art: busto(50, 72, 58, 34, '#4F6D7A') + `<path d="M36 76 H64 V100 H36 Z" fill="#E9E1CF" ${S}/>` + viso(50, 52, { bocca: false }) + `<path d="M46 60 Q50 57 54 60" fill="none" ${S}/><path d="M34 52 Q32 30 50 30 Q68 30 66 52 Q62 40 50 42 Q38 40 34 52 Z" fill="#7A3E2E" ${S}/>`
      + `<path d="M72 60 Q86 52 90 64 Q88 74 76 70" fill="#E9E1CF" ${S}/><path d="M78 62 H86 M78 66 H84" ${S}/>` },

  // ---------------- oggetti ----------------
  { id: 'moka', nome: "'A cuccuma", bg: '#E3A05B', frase: "'A moka! Senza 'e chesta, a Napoli non si sveglia nessuno. Chi offre pe' 'o primo caffè?",
    art: `<path d="M34 104 L38 72 H62 L66 104 Z" fill="#C0C4C8" ${S}/><path d="M38 72 L36 64 H64 L62 72" fill="#9AA0A6" ${S}/><path d="M36 64 L40 36 H60 L64 64 Z" fill="#C0C4C8" ${S}/><path d="M42 36 L44 28 H56 L58 36" fill="#1B1714" ${S}/><circle cx="50" cy="26" r="3" fill="#1B1714" ${S}/><path d="M40 40 L28 34 L32 44" fill="#C0C4C8" ${S}/><path d="M64 44 Q80 46 74 62 L62 60" fill="none" stroke="${K}" stroke-width="5"/><path d="M50 22 Q44 14 50 8 M56 22 Q62 14 56 8" fill="none" stroke="#FFF" stroke-width="2"/>` },
  { id: 'pastiera', nome: "'A pastiera", bg: '#F4D35E', frase: "'A pastiera! Grano, ricotta e fiori d'arancio. Chi non la compra non entra a Pasqua!",
    art: `<ellipse cx="50" cy="82" rx="38" ry="14" fill="#B07A4A" ${S}/><path d="M12 72 V82 A38 14 0 0 0 88 82 V72" fill="#C98A50" ${S}/><ellipse cx="50" cy="72" rx="38" ry="14" fill="#F2C26B" ${S}/><path d="M22 66 L76 80 M30 62 L84 74 M20 76 L70 64 M30 82 L80 68" stroke="#C98A50" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="72" rx="38" ry="14" fill="none" ${S}/><circle cx="76" cy="40" r="5" fill="#FFFFFF" ${S}/><circle cx="84" cy="46" r="4" fill="#FFFFFF" ${S}/>` },
  { id: 'corno', nome: "'O curniciello", bg: '#2E2E2E', frase: "'O curniciello! Rosso, storto e appuntito. Ma attenzione: si nun v'o regalano, nun funziona!",
    art: `<path d="M36 34 Q30 70 64 100 Q50 66 58 34 Z" fill="#D7263D" ${S}/><path d="M38 40 Q36 62 52 84" fill="none" stroke="#FF8A8A" stroke-width="3" stroke-linecap="round"/><rect x="34" y="26" width="26" height="10" rx="3" fill="#E3B23C" ${S}/><circle cx="47" cy="20" r="5" fill="none" stroke="#E3B23C" stroke-width="3"/>` },
  { id: 'vespa', nome: "'A Vespa", bg: '#A8DADC', frase: "'A Vespa! In tre senza casco, 'a spesa in mezzo 'e piedi e 'o cane dietro. Chi offre?",
    art: `<circle cx="28" cy="94" r="10" fill="#1B1714" ${S}/><circle cx="72" cy="94" r="10" fill="#1B1714" ${S}/><circle cx="28" cy="94" r="4" fill="#C0C4C8"/><circle cx="72" cy="94" r="4" fill="#C0C4C8"/><path d="M20 90 Q18 66 40 66 H58 Q60 82 78 86 Q86 88 82 94 H38 Q34 80 20 90 Z" fill="#4FA3A5" ${S}/><path d="M64 66 L70 36" ${S}/><path d="M62 36 H80" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><circle cx="72" cy="44" r="4" fill="#F4D35E" ${S}/><path d="M36 60 H58 Q58 66 54 66 H40 Q36 66 36 60 Z" fill="#7A5230" ${S}/>` },
  { id: 'ombrellone', nome: "L'ombrellone", bg: '#FAD59A', frase: "L'ombrellone! Piantato alle sei del mattino pe' tenere 'o posto in prima fila. Chi lo vuole?",
    art: `<path d="M14 54 Q50 10 86 54 Q74 46 62 54 Q50 46 38 54 Q26 46 14 54 Z" fill="#E63946" ${S}/><path d="M38 54 Q44 24 50 22 Q56 24 62 54" fill="#FFFFFF" ${S}/><path d="M50 22 V100" ${S}/><path d="M12 104 Q50 94 88 104" fill="#F4D7A1" ${S}/><path d="M64 100 L80 80 L84 100" fill="#3C8DD9" ${S}/>` },
  { id: 'panettone', nome: "'O panettone", bg: '#C1121F', frase: "'O panettone! Quello cu' 'e canditi che nessuno se magna. Chi offre? Ve lo do cu' 'o pandoro 'e garanzia!",
    art: `<path d="M24 100 V64 H76 V100 Z" fill="#F4D7A1" ${S}/><path d="M22 66 Q20 30 50 28 Q80 30 78 66 Z" fill="#9C5A2C" ${S}/><path d="M22 66 Q50 74 78 66" fill="none" ${S}/><circle cx="36" cy="82" r="3" fill="#7A3E2E"/><circle cx="58" cy="78" r="3" fill="#D8402F"/><circle cx="48" cy="92" r="3" fill="#3E8E41"/><circle cx="66" cy="90" r="3" fill="#7A3E2E"/><path d="M50 28 L50 18" ${S}/><path d="M44 18 H56" stroke="#E3B23C" stroke-width="3"/>` },
  { id: 'sfogliatella', nome: "'A sfogliatella", bg: '#F1C27D', frase: "'A sfogliatella! Riccia o frolla? Chi 'a compra, se fa 'o vestito pieno 'e zucchero a velo!",
    art: `<path d="M18 86 Q20 40 74 34 Q86 60 80 86 Z" fill="#E7A95B" ${S}/><path d="M26 84 Q30 52 72 44 M34 84 Q38 60 74 54 M44 84 Q48 68 76 64 M56 84 Q60 74 78 74" fill="none" ${S}/><path d="M16 88 H84" ${S}/><circle cx="40" cy="40" r="1.6" fill="#FFF"/><circle cx="56" cy="30" r="1.6" fill="#FFF"/><circle cx="66" cy="22" r="1.6" fill="#FFF"/><circle cx="30" cy="54" r="1.6" fill="#FFF"/>` },
  { id: 'mozzarella', nome: "'A muzzarella", bg: '#7BAE7F', frase: "'A muzzarella 'e bufala! Chiagne latte quando la tagli. Chi offre pe' 'sta bellezza?",
    art: `<path d="M22 70 Q20 40 50 38 Q80 40 78 70 Q76 98 50 98 Q24 98 22 70 Z" fill="#FFFFFF" ${S}/><path d="M38 34 Q50 24 62 34 Q56 40 50 38 Q44 40 38 34 Z" fill="#FFFFFF" ${S}/><path d="M34 60 Q40 54 46 58" fill="none" stroke="#E0E0E0" stroke-width="3" stroke-linecap="round"/><path d="M60 82 Q62 92 58 100" fill="none" stroke="#DDEFF7" stroke-width="3" stroke-linecap="round"/><path d="M78 26 Q86 34 80 42 Q72 34 78 26 Z" fill="#3E8E41" ${S}/>` },
  { id: 'baba', nome: "'O babbà", bg: '#B5651D', frase: "'O babbà! Gonfio, dorato e 'mbriaco 'e rum. Comme a zio Peppe 'a Vigilia!",
    art: `<path d="M30 100 H70 L66 72 H34 Z" fill="#E3B23C" ${S}/><path d="M32 74 Q26 40 50 34 Q74 40 68 74 Z" fill="#D9932B" ${S}/><path d="M38 58 Q40 46 50 44" fill="none" stroke="#F6D48A" stroke-width="4" stroke-linecap="round"/><path d="M34 86 H66 M36 94 H64" stroke="#C17F1F" stroke-width="2"/><path d="M36 44 Q50 30 64 44 Q58 40 50 42 Q42 40 36 44 Z" fill="#FFFFFF" ${S}/><circle cx="50" cy="31" r="5" fill="#D7263D" ${S}/><path d="M50 26 Q54 18 60 16" fill="none" ${S}/>` },
  { id: 'limone', nome: "'O limone", bg: '#2A9D8F', frase: "'O limone 'e Sorrento! Grosso comme a 'nu pallone. Chi offre? Pe' 'o limoncello di nonno!",
    art: `<path d="M18 64 Q20 34 50 32 Q80 34 82 64 Q80 94 50 96 Q20 94 18 64 Z" fill="#F7E14B" ${S}/><path d="M16 64 Q12 62 14 58 M84 64 Q88 66 86 70" fill="none" ${S}/><circle cx="36" cy="54" r="1.5" fill="#D9C12E"/><circle cx="60" cy="74" r="1.5" fill="#D9C12E"/><circle cx="64" cy="50" r="1.5" fill="#D9C12E"/><path d="M50 32 Q52 20 64 16 Q66 28 50 32 Z" fill="#3E8E41" ${S}/>` },
  { id: 'vesuvio', nome: "'O Vesuvio", bg: '#89C2D9', frase: "'O Vesuvio! Sta zitto, sta zitto... ma se vi scordate 'e lui, fa sentire 'a voce. Chi offre?",
    art: `<path d="M8 104 L34 52 Q40 44 46 50 L54 46 Q60 44 64 52 L92 104 Z" fill="#6B5B73" ${S}/><path d="M34 52 Q40 44 46 50 L54 46 Q60 44 64 52 L58 58 L50 54 L42 60 Z" fill="#4A3F52"/><path d="M46 44 Q40 30 48 24 Q46 14 58 14 Q68 10 70 22 Q80 24 74 34 Q70 40 60 38 Q56 46 46 44 Z" fill="#E7E7E7" ${S}/><path d="M8 104 H92" ${S}/><path d="M14 98 Q30 94 44 100 Q62 106 86 98" fill="none" stroke="#4FA3A5" stroke-width="3"/>` },
  { id: 'ciabatta', nome: "'A pantofola", bg: '#F28482', frase: "'A ciabatta 'e mammà! Arma impropria, precisione militare. Chi la compra, comanda in casa!",
    art: `<path d="M30 100 Q14 70 34 30 Q54 18 66 40 Q76 70 62 100 Z" fill="#5E60CE" ${S}/><path d="M30 64 Q48 48 70 62 L68 80 Q48 70 30 82 Z" fill="#F4F1DE" ${S}/><path d="M44 64 L42 76 M54 62 L54 74 M62 64 L64 74" stroke="#5E60CE" stroke-width="2"/><path d="M76 30 L86 22 M80 40 L92 38 M74 20 L78 10" ${S}/>` },
  { id: 'telecomando', nome: "'O telecomando", bg: '#9EA3B0', frase: "'O telecomando! Quello che si perde sempre tra 'e cuscini. Chi lo trova, decide 'o film!",
    art: `<rect x="34" y="20" width="32" height="84" rx="12" fill="#2E2E3A" ${S}/><circle cx="50" cy="34" r="5" fill="#D8402F" ${S}/><circle cx="42" cy="52" r="3.5" fill="#C0C4C8"/><circle cx="50" cy="52" r="3.5" fill="#C0C4C8"/><circle cx="58" cy="52" r="3.5" fill="#C0C4C8"/><circle cx="42" cy="62" r="3.5" fill="#C0C4C8"/><circle cx="50" cy="62" r="3.5" fill="#C0C4C8"/><circle cx="58" cy="62" r="3.5" fill="#C0C4C8"/><rect x="42" y="74" width="16" height="16" rx="4" fill="#4FA3A5" ${S}/><path d="M18 50 Q12 40 18 30 M84 50 Q90 40 84 30" fill="none" ${S}/>` },
  { id: 'pallone', nome: "'O pallone", bg: '#38A169', frase: "'O pallone! Quello che finisce sempre sul balcone d'a signora del primo piano. Chi offre?",
    art: `<circle cx="50" cy="62" r="34" fill="#FFFFFF" ${S}/><path d="M50 48 L62 56 L58 70 H42 L38 56 Z" fill="#1B1714" ${S}/><path d="M50 48 V30 M62 56 L80 50 M58 70 L68 86 M42 70 L32 86 M38 56 L20 50" ${S}/><path d="M42 30 L50 28 L58 30 L56 36 H44 Z M80 50 L84 58 L80 66 L74 62 L76 52 Z M20 50 L16 58 L20 66 L26 62 L24 52 Z" fill="#1B1714"/>` },
  { id: 'pomodoro', nome: "'A pummarola", bg: '#E9D8A6', frase: "'A pummarola San Marzano! Senza 'e chesta, niente ragù 'a domenica. Chi offre?",
    art: `<path d="M18 66 Q16 36 50 34 Q84 36 82 66 Q80 98 50 100 Q20 98 18 66 Z" fill="#E63946" ${S}/><path d="M50 34 L42 26 L50 30 L54 20 L56 30 L66 26 L58 36 Q50 42 42 36 Z" fill="#3E8E41" ${S}/><path d="M30 52 Q34 44 42 44" fill="none" stroke="#FF9AA2" stroke-width="4" stroke-linecap="round"/>` },
  { id: 'peperoncino', nome: "'O cerasiello", bg: '#FFE066', frase: "'O peperoncino! Piccante assai: allontana 'o malocchio, 'a suocera e pure 'e zanzare!",
    art: `<path d="M38 30 Q28 60 46 86 Q58 102 72 100 Q56 90 54 72 Q52 50 58 32 Z" fill="#D62828" ${S}/><path d="M42 40 Q38 60 48 78" fill="none" stroke="#FF7B7B" stroke-width="3" stroke-linecap="round"/><path d="M36 30 Q46 22 60 30 Q54 36 48 34 Q42 36 36 30 Z" fill="#3E8E41" ${S}/><path d="M48 24 Q48 14 56 10" fill="none" stroke="#3E8E41" stroke-width="4" stroke-linecap="round"/>` },
  { id: 'cozza', nome: "'A cozzeca", bg: '#8ECAE6', frase: "'A cozza! Impepata, cu' 'o limone, a Ferragosto. Chi la vuole? È fresca 'e stamattina... forse!",
    art: `<path d="M24 92 Q16 52 46 26 Q60 18 66 32 Q78 66 60 94 Q42 104 24 92 Z" fill="#1D3557" ${S}/><path d="M30 86 Q26 58 48 34 M40 90 Q40 62 56 36 M52 92 Q58 64 62 40" fill="none" stroke="#457B9D" stroke-width="2.4"/><path d="M66 32 Q86 46 82 74 Q78 94 60 94" fill="#F4A261" ${S}/><path d="M68 44 Q78 58 72 80" fill="none" stroke="#E76F51" stroke-width="3"/>` },
  { id: 'grattaevinci', nome: "'O Gratta e vinci", bg: '#80B918', frase: "'O Gratta e vinci! Quello che vince sempre 'o cugino 'e n'amico. Chi offre? Forse è chillo buono!",
    art: `<rect x="20" y="24" width="60" height="78" rx="6" fill="#FFD60A" ${S}/><rect x="28" y="34" width="44" height="12" rx="3" fill="#D8402F" ${S}/><text x="50" y="43" font-size="8" text-anchor="middle" fill="#FFF" font-family="sans-serif" font-weight="800">VINCI</text><rect x="28" y="54" width="44" height="36" rx="4" fill="#B8BDC4" ${S}/><path d="M32 60 L52 58 L46 66 L66 62 L60 72 L40 74 Z" fill="#F7F7F2" stroke="none"/><text x="50" y="70" font-size="9" text-anchor="middle" fill="${K}" font-family="sans-serif" font-weight="800">€ 2</text><circle cx="78" cy="86" r="8" fill="#C9A227" ${S}/>` },
  { id: 'salvagente', nome: "'O salvagente", bg: '#219EBC', frase: "'O salvagente a paperella! Per chi non sa nuotare, ma soprattutto per zio Gennaro. Chi offre?",
    art: `<path d="M14 92 Q30 86 44 92 Q60 98 86 90" fill="none" stroke="#FFFFFF" stroke-width="3"/><ellipse cx="50" cy="72" rx="32" ry="20" fill="#FFB703" ${S}/><ellipse cx="50" cy="70" rx="14" ry="7" fill="#219EBC" ${S}/><path d="M62 54 Q60 30 74 28 Q88 28 86 42 Q86 52 74 54" fill="#FFB703" ${S}/><circle cx="78" cy="38" r="2" fill="${K}"/><path d="M86 42 L96 44 L86 48" fill="#FB8500" ${S}/>` },
  { id: 'sveglia', nome: "'A sveglia", bg: '#FFADAD', frase: "'A sveglia! Suona alle sette, e alle sette e trenta 'a rimettete pe' altri cinque minuti. Chi la compra?",
    art: `<circle cx="50" cy="66" r="30" fill="#E76F51" ${S}/><circle cx="50" cy="66" r="23" fill="#FFF8EA" ${S}/><path d="M50 66 V50 M50 66 L60 72" ${S}/><circle cx="30" cy="36" r="10" fill="#F4A261" ${S}/><circle cx="70" cy="36" r="10" fill="#F4A261" ${S}/><path d="M36 92 L30 102 M64 92 L70 102" ${S}/><path d="M18 52 L10 48 M18 64 H8 M82 52 L90 48 M82 64 H92" ${S}/>` },
];

// La carta intera, pronta da mettere in pagina. small: niente frase, per le mani e i mini-riquadri.
export function cartaSvg(c, opt = {}) {
  if (!c) return '';
  const id = `m-${c.id}-${opt.uid || ''}`;
  return `<svg class="mcard${opt.cls ? ' ' + opt.cls : ''}" viewBox="0 0 100 140" role="img" aria-label="${c.nome.replace(/"/g, '')}" data-k="${c.id}">`
    + `<defs><clipPath id="${id}"><rect x="5" y="5" width="90" height="102" rx="9"/></clipPath></defs>`
    + `<rect x="1.5" y="1.5" width="97" height="137" rx="11" fill="#FFF8EA" stroke="${K}" stroke-width="2.4"/>`
    + `<rect x="5" y="5" width="90" height="102" rx="9" fill="${c.bg}"/>`
    + `<g clip-path="url(#${id})"><circle cx="50" cy="62" r="40" fill="#FFFFFF" opacity=".16"/>${c.art}</g>`
    + `<rect x="5" y="5" width="90" height="102" rx="9" fill="none" stroke="${K}" stroke-width="1.6"/>`
    + `<text x="50" y="127" text-anchor="middle" font-family="'Bricolage Grotesque', system-ui, sans-serif" font-weight="800" font-size="${c.nome.length > 14 ? 9.5 : 11}" fill="${K}">${c.nome}</text>`
    + `</svg>`;
}

export const CARTA = Object.fromEntries(CARTE.map((c) => [c.id, c]));

// Il dorso, uguale per tutte: per i premi coperti e il mazzo.
export function dorsoMercante(uid = '') {
  const id = 'md-' + uid;
  return `<svg class="mcard mcard--dorso" viewBox="0 0 100 140" role="img" aria-label="Carta coperta">`
    + `<defs><pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#7A1F2B"/><rect width="7" height="14" fill="#8E2633"/></pattern></defs>`
    + `<rect x="1.5" y="1.5" width="97" height="137" rx="11" fill="#FFF8EA" stroke="${K}" stroke-width="2.4"/>`
    + `<rect x="6" y="6" width="88" height="128" rx="8" fill="url(#${id})" stroke="${K}" stroke-width="1.6"/>`
    + `<circle cx="50" cy="70" r="20" fill="#F6B73C" stroke="${K}" stroke-width="2.2"/><text x="50" y="77" text-anchor="middle" font-family="'Bricolage Grotesque', system-ui, sans-serif" font-weight="800" font-size="20" fill="${K}">M</text>`
    + `</svg>`;
}
