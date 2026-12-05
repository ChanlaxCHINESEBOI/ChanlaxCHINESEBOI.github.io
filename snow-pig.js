/* BBJ daily snow entrance + very secret pixel pig */
(() => {
  'use strict';
  const motionOK = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  };
  const snowKey = 'bbj-first-snow-day';
  let seen = false;
  try { seen = localStorage.getItem(snowKey) === today(); } catch (_) {}
  if (!seen) {
    try { localStorage.setItem(snowKey,today()); } catch (_) {}
    if (motionOK) {
      const stage = document.createElement('div');
      stage.className = 'bbj-daily-snow';
      stage.setAttribute('aria-hidden','true');
      const title = document.createElement('div');
      title.className = 'bbj-daily-snow-title';
      title.textContent = '❄  WELCOME BACK TO BBJ  ❄';
      stage.appendChild(title);
      const frag = document.createDocumentFragment();
      for (let i=0;i<95;i++) {
        const f = document.createElement('span');
        f.className='bbj-daily-flake';
        f.textContent = i%6===0 ? '✦' : '❄';
        f.style.setProperty('--x', (i*73.71)%100+'%');
        f.style.setProperty('--delay',(-0.12 + (i*17%85)/100)+'s');
        f.style.setProperty('--duration',(2.5 + (i*11%21)/10)+'s');
        f.style.setProperty('--size',(8+(i*13%14))+'px');
        f.style.setProperty('--drift',((i%2?1:-1)*(20+i*7%110))+'px');
        frag.appendChild(f);
      }
      stage.appendChild(frag);
      document.body.appendChild(stage);
      setTimeout(() => {stage.classList.add('bbj-snow-leaving');},3800);
      setTimeout(() => {stage.remove();},5000);
    }
  }

  const trigger = document.getElementById('bbj-secret-speck');
  if (!trigger) return;
  let taps=0, tapTimer;
  const pixels=[
    '..............PPPP........',
    '.............PPPPPP.......',
    '.............PWWWWP.......',
    '......PPPPPPPPWWWWPPPP....',
    '....PPPPPPPPPPPPPPPPPPP...',
    '...PPPPPPPPPPPPPPPPPPPPP..',
    '..PPPPPPPPPPPPPPPPPPPPPPP.',
    '..PPPPPPPPPPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPPPPPPPPPPPP.',
    '.PPPPPPPPPPPPPPPPPPPPPPPP.',
    '..PPPPPPPPPPPPPPPPPPPPPPP.',
    '..PPPPPPPPPPPPPPPPPPPPPPP.',
    '...PPPPPPPPPPPPPPPPPPPPP..',
    '....PPPPPPPPPPPPPPPPPPP...',
    '.....PPPPPPPPPPPPPPPPP....',
    '......PPPPPPPPPPPPPPP.....',
    '.......PPPPPPPPPPPPP......',
    '.......PPPP....PPPP.......',
    '.......PPPP....PPPP.......',
    '.......PPPP....PPPP.......'
  ];
  function drawPig() {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 27 25');
    svg.setAttribute('class','bbj-pixel-pig');
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','A ridiculously round pink pixel pig');
    const add=(x,y,color,w=1,h=1)=>{
      const r=document.createElementNS(ns,'rect');
      r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',w);r.setAttribute('height',h);
      r.setAttribute('fill',color);svg.appendChild(r);
    };
    pixels.forEach((row,y)=>[...row].forEach((c,x)=>{
      if(c==='P')add(x,y,'#f78cbb');
      if(c==='W')add(x,y,'#ffbedb');
    }));
    // A snout, two stupid little eyes, nostrils, and muddy feet.
    add(9,8,'#22223b',2,2);add(18,8,'#22223b',2,2);
    add(11,11,'#ffb5d3',8,5);add(12,13,'#b94b7c',2,2);add(17,13,'#b94b7c',2,2);
    add(8,22,'#733a5c',4,2);add(17,22,'#733a5c',4,2);
    add(4,4,'#ffbedb',2,2);add(21,4,'#ffbedb',2,2);
    return svg;
  }
  const lines=['O I N K. YOU FOUND THE FORBIDDEN HAM.','i am not a list demon. i am a list PIG.','TOP 1 CHALLENGE: TOUCH GRASS (IMPOSSIBLE)','the pig has verified your existence. 100% legit.','NOOOO WHO LET THE PORK OUT'];
  function openPig(){
    if(document.getElementById('bbj-pig-backdrop'))return;
    const backdrop=document.createElement('div');
    backdrop.id='bbj-pig-backdrop';backdrop.className='bbj-pig-backdrop';
    backdrop.setAttribute('role','presentation');
    const box=document.createElement('div');box.className='bbj-pig-dialog';
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Secret pixel pig');
    const close=document.createElement('button');close.type='button';close.className='bbj-pig-close';close.textContent='✕';close.setAttribute('aria-label','Close secret pig');
    const crown=document.createElement('div');crown.className='bbj-pig-crown';crown.textContent='👑 THE SECRET BBJ BOSS 👑';
    const pig=drawPig();
    const headline=document.createElement('h2');headline.textContent='YOU HAVE BEEN OINKED.';
    const quote=document.createElement('p');quote.className='bbj-pig-quote';quote.textContent=lines[Math.floor(Math.random()*lines.length)];
    const btn=document.createElement('button');btn.className='bbj-pig-oink';btn.type='button';btn.textContent='OINK AGAIN 🐽';
    let oinks=0;
    btn.addEventListener('click',()=>{
      oinks++;
      quote.textContent=oinks>=10?'ACHIEVEMENT UNLOCKED: PROFESSIONAL PORKER':lines[(oinks+Math.floor(Math.random()*lines.length))%lines.length];
      pig.classList.remove('bbj-pig-boing');void pig.getBoundingClientRect();pig.classList.add('bbj-pig-boing');
    });
    const hint=document.createElement('div');hint.className='bbj-pig-hint';hint.textContent='secret unlocked • no levels were harmed';
    box.append(close,crown,pig,headline,quote,btn,hint);backdrop.appendChild(box);
    const dismiss=()=>{backdrop.remove();document.removeEventListener('keydown',onKey);trigger.focus({preventScroll:true});};
    const onKey=e=>{if(e.key==='Escape')dismiss();};
    close.addEventListener('click',dismiss);
    backdrop.addEventListener('click',e=>{if(e.target===backdrop)dismiss();});
    document.addEventListener('keydown',onKey);
    document.body.appendChild(backdrop);close.focus();
  }
  trigger.addEventListener('click',()=>{
    taps++;
    clearTimeout(tapTimer);
    tapTimer=setTimeout(()=>{taps=0;},2200);
    if(taps>=5){taps=0;clearTimeout(tapTimer);openPig();}
  });
})();
