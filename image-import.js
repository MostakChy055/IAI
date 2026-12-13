'use strict';
const $=id=>document.getElementById(id);let fields=[],ai={},source=null,selection=null,start=null,cropped=null,proposals=[];
const canvas=$('crop'),ctx=canvas.getContext('2d');
function draw(){if(!source)return;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);if(selection){const {x,y,w,h}=selection;ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.clearRect(x,y,w,h);ctx.drawImage(source,x,y,w,h,x,y,w,h);ctx.strokeStyle='#1463ff';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);}}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))};}
canvas.onpointerdown=e=>{if(!source)return;start=point(e);canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!start)return;const p=point(e);selection={x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),w:Math.abs(p.x-start.x),h:Math.abs(p.y-start.y)};draw();};
canvas.onpointerup=()=>{start=null;};
$('whole').onclick=()=>{if(source){selection={x:0,y:0,w:canvas.width,h:canvas.height};draw();}};
$('image').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20_000_000)throw Error('Choose a PNG, JPEG, or WebP image under 20 MB.');source=await createImageBitmap(f);if(source.width*source.height>40_000_000){source.close();source=null;throw Error('Image dimensions are too large.');}canvas.width=source.width;canvas.height=source.height;selection=null;cropped=null;$('review').classList.add('hidden');$('resultsSection').classList.add('hidden');draw();$('status').textContent='Drag over the part of the image you want to send.';}catch(err){$('status').textContent=err.message;}};
$('prepare').onclick=()=>{try{const url=new URL(ai.endpoint);if(url.protocol!=='https:'||url.username||url.password||!ai.model)throw Error('Configure an HTTPS endpoint and model in profile settings first.');if(!source||!selection||selection.w<10||selection.h<10)throw Error('Select an area of the screenshot first.');const scale=Math.min(1,1600/Math.max(selection.w,selection.h));const out=document.createElement('canvas');out.width=Math.max(1,Math.round(selection.w*scale));out.height=Math.max(1,Math.round(selection.h*scale));out.getContext('2d').drawImage(source,selection.x,selection.y,selection.w,selection.h,0,0,out.width,out.height);cropped=out.toDataURL('image/jpeg',0.85);$('preview').src=cropped;$('dimensions').textContent=`Image sent: ${out.width} × ${out.height} pixels; approximately ${Math.round(cropped.length*3/4/1024)} KB. The crop is scaled down to at most 1600 pixels on its longest side.`;$('destination').textContent=`Provider: ${url.origin} · Model: ${ai.model}`;const catalog=fields.map(f=>({key:f.key,label:f.label,aliases:f.aliases}));$('prompt').value=`Extract visible, filled personal profile answers from this image. Return only a JSON object with an "answers" array. Each item must contain "label", "value", and "existingKey" (the matching key below, or an empty string if no field represents the same fact). Do not invent or infer values. Omit passwords, one-time codes, payment card details, and CAPTCHA answers. Keep different education levels and languages separate. Reuse existing keys for equivalent questions.\nExisting fields (keys, labels, aliases; no values):\n${JSON.stringify(catalog)}`;$('review').classList.remove('hidden');$('resultsSection').classList.add('hidden');$('status').textContent='Review the image and request before sending.';}catch(e){$('status').textContent=e.message;}};
$('send').onclick=async()=>{const button=$('send');try{const url=new URL(ai.endpoint);if(url.protocol!=='https:'||url.username||url.password||!cropped)throw Error('Prepare the request first.');if(!$('apiKey').value)throw Error('Enter an API key.');const granted=await chrome.permissions.request({origins:[`${url.origin}/*`]});if(!granted)throw Error('Provider access was not granted.');button.disabled=true;$('status').textContent='Extracting answers…';const response=await fetch(url.href,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${$('apiKey').value}`},body:JSON.stringify({model:ai.model,messages:[{role:'user',content:[{type:'text',text:$('prompt').value},{type:'image_url',image_url:{url:cropped,detail:$('detail').value}}]}],max_tokens:1200})});if(!response.ok)throw Error(`Provider returned HTTP ${response.status}.`);const data=await response.json();const content=data.choices?.[0]?.message?.content;if(typeof content!=='string')throw Error('Provider returned an unexpected response.');const parsed=JSON.parse(content.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));if(!Array.isArray(parsed.answers))throw Error('The response did not contain an answers array.');proposals=parsed.answers.filter(a=>a&&typeof a.label==='string'&&typeof a.value==='string'&&a.label.trim()&&a.value.trim()&&!/password|passcode|one.?time|\botp\b|credit.?card|card.?number|cvv|cvc|security.?code|captcha/i.test(a.label)).slice(0,100);render();$('resultsSection').classList.remove('hidden');$('status').textContent=`Found ${proposals.length} answer(s). Review them before applying.`;}catch(e){$('status').textContent=`Extraction failed: ${e.message}`;}finally{button.disabled=false;}};
function render(){
  $('results').replaceChildren();
  proposals.forEach((p,index)=>{
    const wrap=document.createElement('div');wrap.className='field';
    const checkLabel=document.createElement('label');checkLabel.className='check';const check=document.createElement('input');check.type='checkbox';check.checked=false;checkLabel.append(check,document.createTextNode(`Include: ${p.label}`));wrap.append(checkLabel);
    const valueLabel=document.createElement('label');valueLabel.textContent='Extracted value';const value=document.createElement('textarea');value.value=p.value;valueLabel.append(value);wrap.append(valueLabel);
    const destLabel=document.createElement('label');destLabel.textContent='Save to';const select=document.createElement('select');
    const empty=document.createElement('option');empty.value='';empty.textContent='Choose a destination';select.append(empty);
    const create=document.createElement('option');create.value='__new__';create.textContent='Create a new field';select.append(create);
    fields.forEach(f=>{const opt=document.createElement('option');opt.value=f.key;opt.textContent=`${f.label}${f.value?' (currently filled)':''}`;select.append(opt);});
    const matched=matchField({label:p.label},fields.map(f=>({...f,value:'available'})));const suggested=fields.some(f=>f.key===p.existingKey)?p.existingKey:matched;
    if(suggested)select.value=suggested;
    destLabel.append(select);wrap.append(destLabel);p.controls={check,value,select};$('results').append(wrap);
  });
}
$('apply').onclick=async()=>{try{
  const selected=proposals.filter(p=>p.controls.check.checked);if(!selected.length)throw Error('Select at least one answer to apply.');
  if(selected.some(p=>!p.controls.select.value||!p.controls.value.value.trim()))throw Error('Choose a destination and provide a value for each selected answer.');
  const data=await chrome.storage.local.get('fields');const latest=data.fields||structuredClone(DEFAULT_FIELDS);const used=new Set();const created=[];
  for(const p of selected){const destination=p.controls.select.value;const value=p.controls.value.value.trim();
    if(destination==='__new__'){
      const label=p.label.trim();const normalized=normalize(label);if(!normalized)throw Error('A new field needs a recognizable label.');
      const duplicate=latest.concat(created).find(f=>[f.label,...(f.aliases||'').split(',')].some(a=>normalize(a)===normalized));
      if(duplicate)throw Error(`“${label}” matches the existing field “${duplicate.label}”. Select that field instead.`);
      let key=normalized.replace(/\s+/g,'_');let suffix=2;while(latest.concat(created).some(f=>f.key===key))key=`${normalized.replace(/\s+/g,'_')}_${suffix++}`;
      created.push({key,label,value,aliases:''});
    }else{
      if(used.has(destination))throw Error('Two selected answers target the same field. Choose one for each field.');used.add(destination);
      const target=latest.find(f=>f.key===destination);const original=fields.find(f=>f.key===destination);if(!target||!original||target.value!==original.value)throw Error('The profile changed since this page opened. Reload and try again.');target.value=value;
    }
  }
  await chrome.storage.local.set({fields:[...created,...latest]});fields=[...created,...latest];$('status').textContent=`Saved ${selected.length} answer(s), including ${created.length} new field(s).`;selected.forEach(p=>p.controls.check.checked=false);render();
}catch(e){$('status').textContent=e.message;}};
(async()=>{const data=await chrome.storage.local.get(['fields','ai']);fields=data.fields||structuredClone(DEFAULT_FIELDS);ai=data.ai||{};$('apiKey').value=ai.apiKey||'';})().catch(e=>$('status').textContent=e.message);
