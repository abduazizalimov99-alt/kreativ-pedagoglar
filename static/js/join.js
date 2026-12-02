(()=>{
 const modal=document.getElementById('joinModal');if(!modal)return;
 const boxes=[...modal.querySelectorAll('.code-box')],err=document.getElementById('joinError'),go=document.getElementById('joinGo');
 const code=()=>boxes.map(b=>b.value).join('');
 const open=()=>{modal.classList.remove('hidden');document.body.classList.add('no-scroll');err.textContent='';boxes.forEach(b=>{b.value='';b.classList.remove('bad')});boxes[0].focus()};
 const close=()=>{modal.classList.add('hidden');document.body.classList.remove('no-scroll')};
 async function submit(){
  const c=code();if(c.length<6){err.textContent='6 ta raqamni to‘liq kiriting.';boxes.find(b=>!b.value)?.focus();return}
  go.disabled=true;err.textContent='';
  try{
   const r=await fetch('/api/join',{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':window.CSRF_TOKEN},body:JSON.stringify({code:c})});
   const out=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(r.status===429?'Juda ko‘p urinish. Biroz kuting.':(out.error||'Xatolik yuz berdi.'));
   location.href=out.url;
  }catch(e){err.textContent=e.message;boxes.forEach(b=>b.classList.add('bad'));modal.querySelector('.join-card').classList.remove('shake');void modal.offsetWidth;modal.querySelector('.join-card').classList.add('shake');go.disabled=false}
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-join-open]')){e.preventDefault();document.getElementById('siteNav')?.parentElement.classList.remove('menu-open');open()}if(e.target===modal||e.target.closest('#joinClose'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.classList.contains('hidden'))close()});
 boxes.forEach((b,i)=>{
  b.addEventListener('input',()=>{b.value=b.value.replace(/\D/g,'').slice(-1);boxes.forEach(x=>x.classList.remove('bad'));err.textContent='';if(b.value&&i<5)boxes[i+1].focus();if(code().length===6)submit()});
  b.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!b.value&&i>0){boxes[i-1].value='';boxes[i-1].focus()}else if(e.key==='ArrowLeft'&&i>0)boxes[i-1].focus();else if(e.key==='ArrowRight'&&i<5)boxes[i+1].focus();else if(e.key==='Enter')submit()});
  b.addEventListener('paste',e=>{const t=(e.clipboardData||window.clipboardData).getData('text').replace(/\D/g,'').slice(0,6);if(!t)return;e.preventDefault();t.split('').forEach((ch,k)=>{boxes[k].value=ch});boxes[Math.min(t.length,5)].focus();if(t.length===6)submit()});
  b.addEventListener('focus',()=>b.select());
 });
 go.onclick=submit;
 if(location.hash==='#join')open();
})();
