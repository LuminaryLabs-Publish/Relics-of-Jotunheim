// Carved capitals, designed only for these two title lines. Paths are actual
// vector outlines; no network font or generated bitmap is needed at boot.
const glyphs={
 R:[37,'M4 0H24L33 6V25L26 31L36 59H26L17 34H12V59H4ZM12 8V26H21L25 22V12L21 8Z'],
 E:[34,'M4 0H32L28 8H13V25H26V33H13V51H31V59H4Z'],
 L:[32,'M4 0H13V50H31L28 59H4Z'],
 I:[17,'M3 0H14V8H12V51H14V59H3V51H5V8H3Z'],
 C:[37,'M13 0H31L35 7L29 13L25 8H16L12 13V46L16 51H26L30 46L35 52L30 59H13L4 51V8Z'],
 S:[36,'M13 0H28L34 6L29 14L24 8H16L12 13V21L33 32V50L26 59H10L3 52L8 45L14 51H23L25 46V37L4 26V10Z'],
 O:[38,'M13 0H27L35 8V50L27 59H12L4 50V9ZM12 14V45L17 51H22L27 46V13L22 8H17Z'],
 F:[33,'M4 0H32L28 8H13V26H27V34H13V59H4Z'],
 J:[33,'M22 0H30V49L22 59H9L1 50L7 43L13 51H18L22 46Z'],
 T:[39,'M1 0H38L33 8H24V59H15V8H5Z'],
 U:[37,'M4 0H12V45L17 51H22L26 46V0H34V51L27 59H12L4 50Z'],
 N:[38,'M4 0H12L27 37V0H35V59H27L12 22V59H4Z'],
 H:[38,'M4 0H12V25H27V0H35V59H27V33H12V59H4Z'],
 M:[47,'M4 0H12L23 28L34 0H43V59H35V21L26 45H21L12 22V59H4Z'],
 ' ':[15,'']
};
function compose(word,{gap,scale,y}){
 let x=0;
 return `<g transform="translate(0 ${y}) scale(${scale})">`+[...word].map(letter=>{
  const [w,d]=glyphs[letter];const here=x;x+=w+gap;
  return d?`<path transform="translate(${here} 0)" d="${d}"/>`:'';
 }).join('')+'</g>';
}
export function relicTitleMarkup(){
 return `<svg class="ro-wordmark" viewBox="0 0 368 104" role="img" aria-label="Relics of Jotunheim">
  <title>Relics of Jotunheim</title>
  <g fill="#d3bd93" fill-rule="evenodd">${compose('RELICS OF',{gap:10,scale:.42,y:1})}</g>
  <g fill="#f1e6cc" fill-rule="evenodd">${compose('JOTUNHEIM',{gap:3.3,scale:1,y:39})}</g>
 </svg>`;
}
