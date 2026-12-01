import * as si from 'simple-icons';
import fs from 'fs';
const by=Object.fromEntries(Object.values(si).filter(x=>x&&x.slug).map(i=>[i.slug,i]));
const S='stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"';
const fill=(slug)=>`<svg viewBox="0 0 24 24" fill="#fff"><path d="${by[slug].path}"/></svg>`;
const T=[
 ['google','Google',by.google.hex, fill('google')],
 ['whatsapp','WhatsApp',by.whatsapp.hex, fill('whatsapp')],
 ['telegram','Telegram',by.telegram.hex, fill('telegram')],
 ['youtube','YouTube',by.youtube.hex, fill('youtube')],
 ['spotify','Spotify','1DB954', fill('spotify')],
 ['claude','Claude',by.claude.hex, fill('claude')],
 ['ukrnet','ukr.net','1565C0', `<div class="word">ukr.net</div>`],
 ['erdr','ЄРДР','1D3F8F', `<svg viewBox="0 0 64 72" fill="none"><path d="M32 3 6 12v20c0 17 11 30 26 37 15-7 26-20 26-37V12L32 3z" stroke="#fff" stroke-width="3.2" stroke-linejoin="round"/><text x="32" y="44" text-anchor="middle" font-family="Inter" font-weight="800" font-size="13.5" fill="#fff" letter-spacing="0">ЄРДР</text></svg>`],
 ['chatgpt','ChatGPT','10A37F', `<svg viewBox="0 0 24 24" ${S}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z"/><path d="M12 6.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#fff"/></svg>`],
 ['police','Поліція','0B3A82', `<svg viewBox="0 0 24 24" ${S}><path d="M12 2.5 4.5 5.5v6c0 5 3.2 8.6 7.5 10 4.3-1.4 7.5-5 7.5-10v-6z"/><path d="M12 7.5l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z" fill="#fff" stroke-width="1"/></svg>`],
 ['court','Судові рішення','7A4E24', `<svg viewBox="0 0 24 24" ${S}><path d="M12 3v18M7 21h10M5 7h14M12 5.5V7"/><path d="M5 7l-3 7a3 3 0 0 0 6 0L5 7zM19 7l-3 7a3 3 0 0 0 6 0l-3-7z"/></svg>`],
 ['expertise','Експертизи','0F766E', `<svg viewBox="0 0 24 24" ${S}><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H11"/><path d="M14 3l5 5h-5z"/><path d="M8 9h3M8 12.5h5"/><circle cx="16" cy="16" r="3.2"/><path d="M18.4 18.4 21 21"/></svg>`],
 ['mvs-edu','Освітній портал МВС','2B6CB0', `<svg viewBox="0 0 24 24" ${S}><path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5"/><path d="M22 9.5V15"/></svg>`],
 ['transcribe','Транскрибація','7C3AED', `<svg viewBox="0 0 24 24" ${S}><path d="M3 12v0M6 9v6M9 5v14M12 8v8M15 10v4"/><path d="M18 9h3M18 12h3M18 15h3"/></svg>`],
 ['power','Графіки відключень','F5B301', `<svg viewBox="0 0 24 24" fill="none" stroke="#1d1d1f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/><path d="M12.8 6.5 10.5 10.5h3L11.2 14" /></svg>`],
 ['3dprint','3D-друк','3A3A3C', `<svg viewBox="0 0 24 24" ${S}><path d="M4 3h16v18H4z"/><path d="M4 7h16M10 7v3h4V7M12 10v2"/><path d="M8 18h8l-1-4H9z"/></svg>`],
];
const hex2=(h)=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];
const mix=(c,t,k)=>c.map((v,i)=>Math.round(v+(t[i]-v)*k));
const css=(c)=>`rgb(${c.join(',')})`;
const lum=(c)=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const out=[];
for (const [id,name,hex,glyph] of T){ let c=hex2(hex); if(lum(c)<0.02) c=[44,44,46];
  const top=css(mix(c,[255,255,255],.15)), bot=css(mix(c,[0,0,0],.12));
  out.push({id,name,html:`<div class="tile" id="t-${id}" style="background:linear-gradient(180deg,${top},${bot})">${glyph}</div>`}); }
fs.writeFileSync('/home/claude/tiles/tiles.json', JSON.stringify(out.map(o=>({id:o.id,name:o.name}))));
fs.writeFileSync('/home/claude/tiles/tiles.html', `<!doctype html><meta charset=utf-8><style>
body{margin:0;background:#000}.tile{width:1000px;height:600px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
.tile::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.13),rgba(255,255,255,0) 50%)}
.tile svg{height:250px;width:auto;position:relative;z-index:1}
#t-erdr svg{height:290px}
.word{font-family:Inter;font-weight:800;font-size:150px;color:#fff;letter-spacing:-5px;position:relative;z-index:1}
</style>${out.map(o=>o.html).join('')}`);
