(()=>{
const KEY='kp_backup_v1',page=location.pathname,csrf=()=>window.CSRF_TOKEN;
if(page!=='/tests'&&page!=='/dashboard')return;
const $=id=>document.getElementById(id);
async function post(data){const r=await fetch('/api/backup/import',{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':csrf()},body:JSON.stringify(data)});const o=await r.json().catch(()=>({}));if(!r.ok)throw Error(o.error||'Tiklashda xatolik.');return o}
function report(o){return `Tiklandi: ${o.added} ta${o.skipped?`, ${o.skipped} ta allaqachon bor`:''}${o.failed?`, ${o.failed} ta xato`:''}.`}
async function run(){
 let data;try{const r=await fetch('/api/backup/export',{credentials:'same-origin'});if(!r.ok)return;data=await r.json()}catch{return}
 let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
 if(data.tests.length){try{localStorage.setItem(KEY,JSON.stringify({saved_at:new Date().toISOString(),tests:data.tests}))}catch{}return}
 if(saved&&saved.tests&&saved.tests.length){
  const host=document.querySelector('.workspace');if(!host)return;
  const box=document.createElement('div');box.className='restore-banner';
  box.innerHTML=`<div><b>Testlaringiz serverda topilmadi.</b><br><span>Bu qurilmada ${saved.tests.length} ta testning zaxira nusxasi bor.</span></div><button class="btn small" type="button">Tiklash</button>`;
  box.querySelector('button').onclick=async e=>{e.target.disabled=true;e.target.textContent='Tiklanmoqda…';try{const o=await post({tests:saved.tests});box.querySelector('span').textContent=report(o);setTimeout(()=>location.reload(),1200)}catch(err){box.querySelector('span').textContent=err.message;e.target.disabled=false;e.target.textContent='Qayta urinish'}};
  host.prepend(box);
 }
}
$('backupFile')?.addEventListener('change',async e=>{
 const f=e.target.files[0],msg=$('backupMsg');if(!f)return;msg.textContent='Tiklanmoqda…';
 try{const o=await post(JSON.parse(await f.text()));msg.textContent=report(o);setTimeout(()=>location.reload(),1200)}catch(err){msg.textContent=err instanceof SyntaxError?'Fayl o‘qilmadi (JSON emas).':err.message}
 e.target.value='';
});
run();
})();
