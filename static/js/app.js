const $=q=>document.querySelector(q);
const drop=$("#drop"),file=$("#file"),preview=$("#preview"),go=$("#go"),loading=$("#loading");
let chosen=null;
drop.onclick=()=>file.click();
["dragover","dragenter"].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.add("hover")}));
["dragleave","drop"].forEach(e=>drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.remove("hover")}));
drop.addEventListener("drop",e=>{file.files=e.dataTransfer.files;file.dispatchEvent(new Event("change"))});
file.onchange=()=>{const f=file.files[0];if(!f)return;chosen=f;preview.src=URL.createObjectURL(f);preview.style.display="block";go.disabled=false};
go.onclick=async()=>{if(!chosen)return;loading.hidden=false;
  const fd=new FormData();fd.append("image",chosen);
  const r=await fetch("/api/predict",{method:"POST",body:fd,credentials:"include"});
  const j=await r.json();loading.hidden=true;
  if(!r.ok){alert(j.error||"error");return}
  $("#result").hidden=false;$("#rD").textContent=j.disease;$("#rC").textContent=j.confidence.toFixed(1);
  $("#rS").textContent=j.status;$("#rN").textContent=j.ndvi.mean.toFixed(3);
  $("#rT").textContent=j.treatment;$("#rF").textContent=j.fertilizer;
  $("#rPdf").href=`/api/report/${j.id}.pdf`;
  new Chart($("#chart"),{type:"bar",data:{labels:j.ndvi.histogram.map((_,i)=>(-1+i*0.1).toFixed(1)),datasets:[{label:"NDVI distribution",data:j.ndvi.histogram,backgroundColor:"#22c55e"}]}});
  loadHist();
};
async function loadHist(){const r=await fetch("/api/history",{credentials:"include"});const rows=await r.json();
  $("#hist").innerHTML=rows.map(p=>`<div class="row">#${p.id} • ${p.disease} (${p.confidence.toFixed(1)}%) • ${p.status} • ${p.created_at}</div>`).join("")||"<p class='muted'>No predictions yet.</p>"}
loadHist();
