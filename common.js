'use strict';
const DEFAULT_FIELDS = [
  ['name.first','First name','first name, given name, given-name'],
  ['name.last','Last name','last name, surname, family name, family-name'],
  ['name.english','Full name (English)','full name, applicant name, candidate name, name in english'],
  ['name.bangla','Full name (Bangla)','নাম, বাংলায় নাম, name in bangla, name in bengali'],
  ['father.name','Father’s name','father name, father’s name, fathers name'],
  ['mother.name','Mother’s name','mother name, mother’s name, mothers name'],
  ['email','Email','email, email address'], ['phone','Phone','phone, phone number, mobile number'],
  ['address','Address','address, present address, mailing address'],
  ['employment.company','Company','company, employer, organization'], ['employment.role','Designation','designation, job title, position'],
  ['experience','Experience','experience, years of experience, total experience'],
  ...['ssc','hsc','bsc'].flatMap(level => [
    [`education.${level}.institution`,`${level.toUpperCase()} institution`,`${level} institution, ${level} school, ${level} college, ${level} university`],
    [`education.${level}.result`,`${level.toUpperCase()} result`,`${level} result, ${level} gpa, ${level} cgpa`],
    [`education.${level}.year`,`${level.toUpperCase()} passing year`,`${level} passing year, ${level} year`]
  ])
].map(([key,label,aliases]) => ({key,label,aliases,value:''}));
async function ensureNameFields() {
  const data = await chrome.storage.local.get(['fields', 'nameFieldsAdded']);
  if (data.nameFieldsAdded) return;
  const fields = Array.isArray(data.fields) ? data.fields.slice() : structuredClone(DEFAULT_FIELDS);
  for (const key of ['name.first', 'name.last']) {
    if (!fields.some(f => f.key === key)) fields.push({...DEFAULT_FIELDS.find(f => f.key === key)});
  }
  await chrome.storage.local.set({fields, nameFieldsAdded:true});
}
function normalize(s) { return String(s || '').toLocaleLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' '); }
function matchField(question, fields) {
  const text = normalize([question.context, question.label, question.name, question.placeholder, question.autocomplete].filter(Boolean).join(' '));
  const label = normalize(question.label);
  const scores = fields.filter(f => f.value).map(f => {
    let score = 0;
    for (const a of [f.label, f.key.replace(/[._]/g,' '), ...(f.aliases || '').split(',')]) {
      const alias = normalize(a); if (!alias) continue;
      if (label === alias) score = Math.max(score, 100 + alias.length);
      else if ((` ${text} `).includes(` ${alias} `)) score = Math.max(score, 50 + alias.length);
    }
    const level = f.key.match(/^education\.(ssc|hsc|bsc)\./)?.[1];
    if (level && !new RegExp(`\\b${level}\\b`).test(text)) score = 0;
    if (f.key === 'name.english' && /bangla|bengali|বাংলা/.test(text)) score = 0;
    return {field:f, score};
  }).filter(x => x.score).sort((a,b) => b.score-a.score);
  return scores.length && (!scores[1] || scores[0].score > scores[1].score) ? scores[0].field.key : '';
}
if (typeof module !== 'undefined') module.exports = {normalize, matchField, DEFAULT_FIELDS};
