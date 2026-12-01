
document.addEventListener('click',async e=>{
 const copy=e.target.closest('[data-copy]'); if(copy){try{await navigator.clipboard.writeText(copy.dataset.copy);copy.textContent='Nusxalandi ✓'}catch{prompt('Havolani nusxalang:',copy.dataset.copy)}}
 const del=e.target.closest('[data-delete]');if(del){if(!confirm('Ushbu testni va uning natijalarini o‘chirishni xohlaysizmi?'))return;const r=await fetch(`/api/tests/${del.dataset.delete}`,{method:'DELETE',headers:{'X-CSRFToken':window.CSRF_TOKEN}});if(r.ok)del.closest('.test-card').remove();else alert('Testni o‘chirib bo‘lmadi.')}
 const save=e.target.closest('.save-review');if(save){const card=save.closest('.answer-review'),points=card.querySelector('.review-points').value,feedback=card.querySelector('.review-feedback').value;const r=await fetch(`/api/answers/${save.dataset.answer}/review`,{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':window.CSRF_TOKEN},body:JSON.stringify({points,feedback})});const d=await r.json();if(r.ok){save.textContent='Saqlandi ✓'}else alert(d.error||'Xatolik yuz berdi.')}
});
const search=document.getElementById('testSearch'),filter=document.getElementById('gameFilter');
function filterTests(){if(!search)return;let count=0;document.querySelectorAll('.searchable').forEach(c=>{const show=c.dataset.title.includes(search.value.toLowerCase())&&(!filter.value||filter.value===c.dataset.game);c.classList.toggle('hidden',!show);if(show)count++});document.getElementById('noMatches')?.classList.toggle('hidden',count!==0)}
search?.addEventListener('input',filterTests);filter?.addEventListener('change',filterTests);
