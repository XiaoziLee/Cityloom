const lines={
  down:'M6 9l6 6 6-6',undo:'M9 5 3 11l6 6M4 11h9c5 0 7 3 7 8',redo:'M15 5l6 6-6 6m5-6h-9c-5 0-7 3-7 8',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',frame:'M4 9V5h5M15 5h5v4M20 15v4h-5M9 19H4v-4M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  blueprint:'M3 3h18v18H3zM3 14h7V3m4 18v-8h7M10 9h5',
  orbit:'M20 11a9 4 0 1 1-9-3M17 9l4 2-2 4M12 4a4 8 0 1 0 2 15',
  help:'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M9.4 9a2.7 2.7 0 1 1 4.5 2.3c-1.3 1-1.9 1.2-1.9 2.5M12 17h.01',
  camera:'M3 8Q3 6 5 6h3l1.5-2h5L16 6h3q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM8 12.5a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  walk:'M14 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 14 4M5 13l2-4 5-2 2 4 5 2m-7-6-2 8-5 6m5-6 5 2 1 5',
  car:'M4 16v3m16-3v3M2 16v-5l2-1 2-5h12l2 5 2 1v5ZM4 10h16M6 13h2m8 0h2',
  play:'M7 4 20 12 7 20Z',moon:'M20 15A9 9 0 0 1 9 4a8.7 8.7 0 1 0 11 11Z',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  evening:'M3 17h18M6 21h12M6 14a6 6 0 0 1 12 0M12 3v2M4 7l1.5 1.5M20 7l-1.5 1.5',
  save:'M5 16v4h14v-4M12 3v12m-5-5 5 5 5-5',folder:'M3 18V5h7l2 3h9v10H3Zm0 0 3-7h15',
  new:'M12 3l10 6-10 6L2 9ZM2 14l10 6 10-6',city:'M3 20h18M4 20V9h5v11m0-16h7v16m0-8h4v8M12 7v1m0 3v1',
  pencil:'M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3',close:'M6 6l12 12M6 18 18 6',
  trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5',
  clone:'M8 8h12v12H8ZM4 16V4h12',
  rotate:'M5 10a7.6 7.6 0 1 1 1 7m-2-7h6m-6 0V4',
  focus:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M9 12h6m-3-3v6',
  height:'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4',width:'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4',
  bend:'M4 18Q4 5 20 5M14 2l6 3-3 5',move:'M12 2v20m-4-4 4 4 4-4M8 6l4-4 4 4M2 12h20M6 8l-4 4 4 4M18 8l4 4-4 4',
  check:'M4 13l5 5L20 6',cursor:'M4 3l16 7-7 3-3 7z'
}
export const svg=k=>'<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="'+lines[k]+'"/></svg>'
export const logo='<svg viewBox="0 0 42 42" aria-hidden="true"><rect x="0" width="42" height="42" rx="13" fill="#11675e"/><circle cx="30" cy="11" r="5.3" fill="#ffbd5b"/><path fill="#f8fbec" d="M7 30V18l6-3v14l2-1V10l7-4v21l2 1V17l6 3v10l-11-4z"/><path d="M6 32q8-5 15-1t15-1M11 36q5-3 11-1t9 0" fill="none" stroke="#94e7d2" stroke-width="1.7" stroke-linecap="round"/></svg>'
const art={
  select:'<path d="M8 4 35 18l-12 4-5 12Z" fill="#fff" stroke="#234951" stroke-linejoin="round" stroke-width="2.4"/><path d="M22 22l9 10" stroke="#234951" stroke-width="3"/>',
  build:'<path fill="#448b99" d="M6 34V11l13-6v26l-6 4z"/><path fill="#9ed0d2" d="m19 5 9 4v22l-9 2z"/><path d="m6 11 13-6 8 4-12 5z" fill="#d8eded"/><path fill="#e58850" d="M16 35V22l10-5 9 3v12l-10 5z"/><path fill="#ffd391" d="m26 17 9 3v12l-9 4z"/><path d="m16 22 10-5 9 3-10 5z" fill="#fff0c9"/><path stroke="#e9fcf1" stroke-width="2" d="M9 16v13m4-14v14m6-3v6m4-5v6"/>',
  road:'<path d="m2 25 19 11 17-21L20 6z" fill="#4f6b78"/><path fill="#acc3c6" d="m2 25 18 10 18-20v4L21 39 2 28z"/><path d="M6 25 22 9m-3 23 16-18" stroke="#fcf6df" stroke-width="1.5"/><path d="M12 29 29 11" stroke="#ffcf6b" stroke-width="2.1" stroke-dasharray="5 3"/><path d="m29 21 0-15h-5" stroke="#426574" stroke-width="2" fill="none" stroke-linecap="round"/>',
  green:'<ellipse cx="20" cy="32" rx="16" ry="5" fill="#9fca77"/><path fill="#348b6d" d="m12 4 10 15h-4l5 9H2l5-9H4z"/><path stroke="#745640" stroke-width="2.6" d="M12 23v8m15-13v15"/><path d="M18 19c-1-11 11-15 15-6 9 14-10 19-15 6" fill="#6dae50"/><path fill="#b5d967" d="M19 18c2-11 13-11 14-1-1 5-13 7-14 1"/>',
  street:'<path fill="#2c7776" d="M5 12h30v23H5z"/><path fill="#ffe2a4" d="M14 20h7v15h-7zm10 0h8v9h-8z"/><path d="M8 6h24l6 11H2z" fill="#e96d53"/><path d="M12 6 9 17m10-11v11M27 6l3 11" stroke="#fff2ce" stroke-width="4"/><path stroke="#fff3df" stroke-width="2" d="M4 35h32"/>',
  icon:'<g stroke-width="1.8" fill="none" stroke="#d96441"><circle cx="20" cy="17" r="14"/><path d="m20 3v28M6 17h28M10 7l20 20M10 27 30 7"/></g><path d="m11 36 9-19 9 19M7 36h26" stroke-width="2.7" stroke="#3c7980" fill="none"/>'+Array.from({length:8},(_,i)=>'<rect transform="rotate('+45*i+' 20 17)" x="17.3" y=".5" width="5.4" height="5.4" rx="2" fill="'+['#ffb13e','#e86748','#389695'][i%3]+'"/>').join(''),
  erase:'<path d="M4 16 16 5l8 5-6 5 16 16-5 5-16-17-4 4z" fill="#54727b"/><path d="M7 12 13 6l6 7-6 6z" fill="#f59765"/><path d="m17 23 5-5 12 12-5 5z" fill="#cb8059"/>'
}
export const artwork=k=>'<svg class="art" viewBox="0 0 40 40" aria-hidden="true">'+art[k]+'</svg>'
