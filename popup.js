'use strict';
const $=id=>document.getElementById(id); let tab, fields=[], questions=[], mappings={};
function signature(q){return JSON.stringify([q.label,q.name,q.type]);}
function mappingKey(q){return JSON.stringify(q.frameOrigin?[q.label,q.context,q.name,q.type,q.frameOrigin]:[q.label,q.context,q.name,q.type]);}
async function inject(){await chrome.scripting.executeScript({target:{tabId:tab.id},files:['scanner.js']});}
let pendingOrigins=[], retryFrameScan=null, frameNotice='';
async function scanFrames(){
  const frames=await chrome.webNavigation.getAllFrames({tabId:tab.id});
  if(!frames)throw Error('Could not inspect frames on this page.');
  const results=[], missing=new Set();let inaccessible=0;
  for(const frame of frames){
    try{
      const [injection]=await chrome.scripting.executeScript({target:{tabId:tab.id,frameIds:[frame.frameId]},files:['scanner.js']});
      const [response]=await chrome.scripting.executeScript({target:{tabId:tab.id,documentIds:[injection.documentId]},func:()=>window.__formFiller.scan()});
      let frameOrigin='';try{if(frame.frameId!==0)frameOrigin=new URL(frame.url).origin;}catch{}
      results.push(...response.result.map(q=>({...q,frameId:frame.frameId,documentId:injection.documentId,frameOrigin})));
    }catch(e){
      if(frame.frameId===0)throw e;
      try{const url=new URL(frame.url);if(url.protocol==='https:'){const origin=`${url.origin}/*`;if(!await chrome.permissions.contains({origins:[origin]}))missing.add(origin);else inaccessible++;}else inaccessible++;}catch{inaccessible++;}
    }
  }
  pendingOrigins=[...missing];
  frameNotice=(missing.size?` Some embedded frames need access: ${[...missing].map(x=>new URL(x).host).join(', ')}.`:'')+(inaccessible?' Some embedded frames could not be accessed.':'');
  if(missing.size)$('allowFrames').classList.remove('hidden');
  return results;
}
$('allowFrames').onclick=async()=>{
  try{const granted=await chrome.permissions.request({origins:pendingOrigins});if(!granted){$('status').textContent='Access was not granted. Embedded forms on those sites cannot be scanned.';return;}if(retryFrameScan)await retryFrameScan();}
  catch(e){$('status').textContent=`Could not request embedded form access: ${e.message}`;}
};
async function scan(){
  resetView(); retryFrameScan=scan; $('status').textContent='Scanning…';
  try {questions=await scanFrames(); await ensureNameFields(); const data=await chrome.storage.local.get(['fields','mappings']);fields=data.fields||DEFAULT_FIELDS;mappings=data.mappings||{};
    if(!questions.length){$('status').textContent='No supported visible fields found.'+frameNotice;return;}
    questions.forEach(q=>{const wrap=document.createElement('div');wrap.className='field';const label=document.createElement('label');label.textContent=q.label;wrap.append(label);const info=document.createElement('div');info.className='badge';info.textContent=[q.context,q.frameOrigin?`Embedded: ${q.frameOrigin}`:'',q.type,q.value?'Already has a value':''].filter(Boolean).join(' · ');wrap.append(info);const select=document.createElement('select');select.setAttribute('aria-label',`Answer for ${q.label}`);const empty=document.createElement('option');empty.value='';empty.textContent='Leave blank / choose a saved field';select.append(empty);fields.filter(f=>f.value).forEach(f=>{const o=document.createElement('option');o.value=f.key;o.textContent=`${f.label}: ${f.value}`;select.append(o);});const saved=mappings[tab.url && new URL(tab.url).origin]?.[mappingKey(q)];select.value=fields.some(f=>f.key===saved && f.value)?saved:matchField(q,fields);wrap.append(select);q.select=select;$('results').append(wrap);});
    $('controls').classList.remove('hidden');$('status').textContent=`Found ${questions.length} supported field(s). Check each selection before filling.${frameNotice}`;
  } catch(e){$('status').textContent=`Could not scan this page: ${e.message}. Browser internal pages and some embedded forms are not accessible.`;}
}
function resetView(){
  $('results').replaceChildren();
  for(const id of ['controls','importControls','jobControls','allowFrames']) $(id).classList.add('hidden');
}
let captured=[];
$('capture').onclick=async()=>{
  resetView(); retryFrameScan=$('capture').onclick; $('status').textContent='Reading filled answers…';
  try {
    const result=await scanFrames();
    await ensureNameFields();
    const data=await chrome.storage.local.get(['fields','mappings']);
    fields=data.fields||structuredClone(DEFAULT_FIELDS); mappings=data.mappings||{};
    captured=result.filter(q=>q.value && q.value.trim());
    if(!captured.length){$('status').textContent='No filled supported fields found on this page.'+frameNotice;return;}
    const origin=new URL(tab.url).origin;
    captured.forEach(q=>{
      const wrap=document.createElement('div');wrap.className='field';
      const label=document.createElement('label');label.textContent=[q.context,q.label].filter(Boolean).join(' · ');wrap.append(label);
      const value=document.createElement('textarea');value.value=q.value;value.rows=2;value.setAttribute('aria-label',`Value for ${q.label}`);wrap.append(value);
      const select=document.createElement('select');select.setAttribute('aria-label',`Save ${q.label} to`);
      for(const [key,text] of [['','Skip'],['__new__','Add as a new field'],...fields.map(f=>[f.key,`${f.label}${f.value ? ': '+f.value : ' (empty)'}`])]){const o=document.createElement('option');o.value=key;o.textContent=text;select.append(o);}
      const saved=mappings[origin]?.[mappingKey(q)];
      select.value=fields.some(f=>f.key===saved)?saved:(matchField(q,fields.map(f=>({...f,value:'match'})))||'__new__');
      wrap.append(select);q.input=value;q.select=select;$('results').append(wrap);
    });
    $('importControls').classList.remove('hidden');$('status').textContent='Review values and destinations. Saving updates selected existing fields.'+frameNotice;
  }catch(e){$('status').textContent=`Could not read this page: ${e.message}`;}
};
$('saveAnswers').onclick=async()=>{
  try {
    const data=await chrome.storage.local.get('fields');
    const updated=structuredClone(data.fields||DEFAULT_FIELDS), used=new Set();let count=0;
    for(const q of captured){
      const destination=q.select.value, value=q.input.value.trim();
      if(!destination||!value)continue;
      if(destination==='__new__'){
        const label=[q.context,q.label].filter(Boolean).join(' · ');
        if(updated.some(f=>normalize(f.label)===normalize(label)))throw Error(`A field named “${label}” already exists. Choose it as the destination.`);
        const base=normalize(label).replace(/ /g,'.')||'field';let key=base,n=2;
        while(updated.some(f=>f.key===key))key=`${base}.${n++}`;
        updated.push({key,label,aliases:'',value});
      }else{
        if(used.has(destination))throw Error('Multiple answers have the same destination. Choose a different destination or skip one.');
        const field=updated.find(f=>f.key===destination);if(!field)throw Error('A destination was removed. Read the form again.');
        used.add(destination);field.value=value;
      }
      count++;
    }
    if(!count)throw Error('Select at least one answer with a value.');
    await chrome.storage.local.set({fields:updated});fields=updated;resetView();$('status').textContent=`Saved ${count} answer(s) to your profile.`;
  }catch(e){$('status').textContent=`Could not save answers: ${e.message}`;}
};
$('responsibilities').onclick=async()=>{
  resetView();$('status').textContent='Looking for job responsibilities…';
  try{await inject();const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>window.__formFiller.responsibilities()});
    if(!result){$('status').textContent='No responsibilities section found. The page may use a different heading or layout.';return;}
    $('jobText').value=result;$('jobControls').classList.remove('hidden');$('status').textContent='Review and edit the extracted text before copying.';
  }catch(e){$('status').textContent=`Could not read this page: ${e.message}`;}
};
$('copyJob').onclick=async()=>{try{await navigator.clipboard.writeText($('jobText').value);$('status').textContent='Job responsibilities copied.';}catch(e){$('status').textContent=`Copy failed: ${e.message}`;}};
$('scan').onclick=scan;
$('fill').onclick=async()=>{
  const selected=questions.filter(q=>q.select.value);
  if(!selected.length){$('status').textContent='Select at least one saved field.';return;}
  const groups=new Map();
  for(const q of selected){
    let value=fields.find(f=>f.key===q.select.value).value;
    if(/block|capital|uppercase/i.test([q.label,q.placeholder,q.context].join(' ')) && q.select.value==='name.english')value=value.toLocaleUpperCase();
    if(!groups.has(q.documentId))groups.set(q.documentId,[]);
    groups.get(q.documentId).push({index:q.index,signature:signature(q),value});
  }
  const results=[];
  for(const [documentId,items] of groups){
    try{const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id,documentIds:[documentId]},func:(items,overwrite)=>window.__formFiller.fill(items,overwrite),args:[items,$('overwrite').checked]});results.push(...result);}
    catch(e){results.push(...items.map(()=>({ok:false,reason:'Frame changed or is no longer accessible; scan again.'})));}
  }
  const failures=results.filter(x=>!x.ok);$('status').textContent=`Filled ${results.length-failures.length} of ${results.length}. ${[...new Set(failures.map(f=>f.reason))].join(' ')}`;
};
$('remember').onclick=async()=>{const origin=new URL(tab.url).origin;const site=mappings[origin]||{};questions.forEach(q=>{if(q.select.value)site[mappingKey(q)]=q.select.value;else delete site[mappingKey(q)];});mappings[origin]=site;await chrome.storage.local.set({mappings});$('status').textContent='Selections saved for this site and these field labels.';};
$('settings').onclick=()=>chrome.runtime.openOptionsPage();
$('draft').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL(`draft.html?tab=${tab.id}`)});
(async()=>{[tab]=await chrome.tabs.query({active:true,currentWindow:true});try{$('site').textContent=new URL(tab.url).host||tab.url;}catch{$('site').textContent='Current page';}})();
