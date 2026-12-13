'use strict';
const $ = id => document.getElementById(id);
let fields = [];
let toastTimer;
function notify(message, isError = false) {
  $('status').textContent = message;
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.toggle('error', isError);
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 4000);
}
function render() {
  $('fields').replaceChildren();
  fields.forEach((field, index) => {
    const div = document.createElement('div'); div.className='field field-grid';
    for (const [key,title] of [['key','Unique key'],['label','Field name'],['value','Value'],['aliases','Alternative names']]) {
      const wrap=document.createElement('div'); if(key==='value'||key==='aliases') wrap.className='wide';
      const label=document.createElement('label'); label.textContent=title; const input=key==='value'?document.createElement('textarea'):document.createElement('input'); input.value=field[key]||''; input.addEventListener('input',()=>field[key]=input.value); label.append(input); wrap.append(label); div.append(wrap);
    }
    const remove=document.createElement('button'); remove.className='danger'; remove.textContent='Remove field'; remove.addEventListener('click',()=>{fields.splice(index,1);render();notify('Field removed. Save your profile to keep this change.');}); div.append(remove); $('fields').append(div);
  });
}
async function save() {
  const keys=fields.map(f=>f.key.trim());
  if(keys.some(k=>!k)||new Set(keys).size!==keys.length){notify('Each field needs a unique, non-empty key.', true);return false;}
  fields.forEach((f,i)=>f.key=keys[i]);
  try { await chrome.storage.local.set({fields, resume:$('resume').value, letter:$('letter').value, ai:{endpoint:$('endpoint').value.trim(),model:$('model').value.trim(),apiKey:$('apiKey').value,price:$('price').value,outputPrice:$('outputPrice').value}}); notify('Profile saved successfully.'); return true; } catch (error) { notify(`Could not save profile: ${error.message}`, true); return false; }
}
async function load(){await ensureNameFields();const data=await chrome.storage.local.get(null);fields=Array.isArray(data.fields)?data.fields:structuredClone(DEFAULT_FIELDS); for(const k of ['resume','letter']) $(k).value=data[k]||''; for(const k of ['endpoint','model','apiKey','price','outputPrice']) $(k).value=data.ai?.[k]||'';render();}
$('imageImport').onclick=async()=>{if(await save()) location.href='image-import.html';};
$('save').onclick=save; $('saveBottom').onclick=save; $('add').onclick=()=>{fields.unshift({key:'',label:'',value:'',aliases:''});render();$('fields').scrollIntoView({behavior:'smooth'});$('fields').querySelector('input')?.focus({preventScroll:true});$('fields').firstElementChild?.classList.add('field-new');notify('New field added. Enter its details and save your profile.');};
$('export').onclick=async()=>{if(!await save())return;const data=await chrome.storage.local.get(null);delete data.ai?.apiKey;const blob=new Blob([JSON.stringify({version:1,...data},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='form-filler-backup.json';a.click();URL.revokeObjectURL(url);notify('Backup exported without the API key. Keep it private.');};
document.querySelector('label[for=import]').addEventListener('keydown', e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('import').click();}});
$('import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>10_000_000)throw Error('Backup is too large.');const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.fields)||!data.fields.every(f=>f && ['key','label','value','aliases'].every(k=>typeof f[k]==='string'))||new Set(data.fields.map(f=>f.key.trim())).size!==data.fields.length||data.fields.some(f=>!f.key.trim()))throw Error('Invalid backup format.');if(!confirm('Replace the current saved profile and mappings with this backup?'))return;await chrome.storage.local.clear();await chrome.storage.local.set({fields:data.fields,resume:typeof data.resume==='string'?data.resume:'',letter:typeof data.letter==='string'?data.letter:'',ai:data.ai && typeof data.ai==='object'?data.ai:{},mappings:data.mappings && typeof data.mappings==='object'?data.mappings:{}});await load();notify('Backup restored.');}catch(err){notify(`Import failed: ${err.message}`, true);}finally{e.target.value='';}};
load().catch(e=>notify(e.message, true));
