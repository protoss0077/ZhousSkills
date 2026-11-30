JSON.stringify((() => {
  const cnt = (map, k) => map.set(k, (map.get(k)||0)+1);
  const txt = new Map(), bg = new Map(), bd = new Map();
  const els = [...document.querySelectorAll('body *')];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const s = getComputedStyle(el);
    if (el.textContent && el.textContent.trim().length > 0) cnt(txt, s.color);
    if (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)') cnt(bg, s.backgroundColor);
    if (s.borderTopWidth !== '0px' && s.borderTopStyle !== 'none') cnt(bd, s.borderTopColor);
  }
  const top = (m, n) => [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([v,c])=>({value:v,count:c}));
  const pick = sel => { const e = document.querySelector(sel); if(!e) return null; const s=getComputedStyle(e); const r=e.getBoundingClientRect(); return {fontFamily:s.fontFamily, fontSize:s.fontSize, fontWeight:s.fontWeight, lineHeight:s.lineHeight, color:s.color, background:s.backgroundColor, width:Math.round(r.width), height:Math.round(r.height)}; };
  const b = getComputedStyle(document.body);
  return {
    url: location.href,
    title: document.title,
    body: {fontFamily:b.fontFamily, fontSize:b.fontSize, lineHeight:b.lineHeight, color:b.color, background:b.backgroundColor},
    h1: pick('h1'), h2: pick('h2'), h3: pick('h3'),
    link: (()=>{const a=document.querySelector('a'); if(!a) return null; const s=getComputedStyle(a); return {color:s.color, textDecoration:s.textDecorationLine};})(),
    code: (()=>{const c=document.querySelector('code,pre'); if(!c) return null; const s=getComputedStyle(c); return {fontFamily:s.fontFamily, fontSize:s.fontSize, background:s.backgroundColor, color:s.color};})(),
    container: (()=>{ let best=null; for(const el of els){ const r=el.getBoundingClientRect(); if(r.width>600 && r.width<1400 && (!best||r.width>best.w)) best={w:Math.round(r.width), cls:(el.className&&String(el.className).slice(0,60))||el.tagName}; } return best; })(),
    topTextColors: top(txt, 8),
    topBgColors: top(bg, 8),
    topBorderColors: top(bd, 5),
    stylesheets: [...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href).slice(0,8),
    hasGoogleFonts: !!document.querySelector('link[href*="fonts.googleapis.com"], link[href*="fonts.gstatic.com"]')
  };
})())
