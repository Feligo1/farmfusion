(()=>{
const pages={
 index:'Herd register',traceability:'Identity & traceability',livestock:'Animal observations',crop:'Crop health',irrigation:'Smart irrigation',soil:'Soil & fertilizer',storage:'Grain storage',operations:'Farm operations'
}
const current=document.body.dataset.section
const title=pages[current]
document.title=title+' | FarmFusion'
const links=Object.entries(pages).map(([key,name])=>'<a href="'+key+'.html?ui=2" '+(key===current?'aria-current="page"':'')+'>'+name+'</a>').join('')
document.body.insertAdjacentHTML('afterbegin','<header class="mast"><a class="wordmark" href="index.html?ui=2">Farm<i>Fusion</i></a><button id="theme" type="button">Dark mode</button><nav aria-label="Farm tools">'+links+'</nav></header>')
const intro=document.querySelector('.intro')
intro.insertAdjacentHTML('afterbegin','<small>Copperbelt · Zambia</small><h1>'+title+'</h1>')
intro.insertAdjacentHTML('beforeend',`<svg viewBox="0 0 640 300" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
<defs><linearGradient id="fade"><stop stop-color="#123d30"/><stop offset=".45" stop-color="#123d30" stop-opacity="0"/></linearGradient>
<g id="ox"><path fill="currentColor" d="M0 45Q3 24 25 22L99 24Q119 1 133 18L144 26L160 21L151 32L161 51Q162 62 148 58L130 48L119 68L112 72L114 113H104L99 73L88 112H78L85 68Q54 76 34 66L29 82L39 113H28L14 79L8 113H-2L4 64Z"/><path d="M139 30Q122 26 127 9Q129 22 144 22M143 24Q157 19 157 7Q164 22 146 30" fill="#f8db99"/><path d="M9 32Q-5 32 -8 82" stroke="currentColor" stroke-width="4" fill="none"/></g></defs>
<path fill="#84ac8b" d="M0 0H640V300H0Z"/><circle cx="450" cy="112" r="73" fill="#ffe1a1"/>
<path fill="#507d67" d="M0 134Q120 72 288 138T640 90V300H0Z"/><path fill="#b0bc76" d="M0 163Q170 205 396 155T640 165V300H0Z"/>
<path fill="#698952" d="M0 158Q390 145 640 242V300H0Z"/><path fill="#244f39" d="M0 268Q355 188 640 223V300H0Z"/>
<use href="#ox" transform="translate(280 133) scale(.57)" color="#314937"/><use href="#ox" transform="translate(559 126) scale(-1.1 1.1)" color="#102d26"/><use href="#ox" transform="translate(324 202) scale(.53)" color="#e3b477"/><path fill="url(#fade)" d="M0 0H640V300H0Z"/></svg>`)
document.querySelector('footer').insertAdjacentHTML('afterbegin','<b>FarmFusion · Research demo</b> &nbsp; Records stay in this browser. ')
function theme(dark){document.body.classList.toggle('dark',dark);document.getElementById('theme').textContent=dark?'Light mode':'Dark mode'}
theme(matchMedia('(prefers-color-scheme:dark)').matches)
try{if(localStorage.ffTheme)theme(localStorage.ffTheme==='dark')}catch{}
document.getElementById('theme').onclick=()=>{theme(!document.body.classList.contains('dark'));try{localStorage.ffTheme=document.body.classList.contains('dark')?'dark':'light'}catch{}}

if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{})
})();