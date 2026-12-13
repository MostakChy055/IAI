const {test}=require('node:test');const assert=require('node:assert/strict');const {matchField,DEFAULT_FIELDS}=require('../common.js');
const fields=DEFAULT_FIELDS.map(f=>({...f,value:'test'}));
test('recognizes names and protects Bangla from English matches',()=>{assert.equal(matchField({label:'Full name'},fields),'name.english');assert.equal(matchField({label:'নাম'},fields),'name.bangla');assert.equal(matchField({label:'Name in Bangla'},fields),'name.bangla');});
test('uses education context and avoids guessing without it',()=>{assert.equal(matchField({label:'Institution',context:'SSC'},fields),'education.ssc.institution');assert.equal(matchField({label:'Institution'},fields),'');});
test('matches custom aliases and ignores blank values',()=>{const custom=[{key:'thesis',label:'Thesis',aliases:'research title',value:'A'}];assert.equal(matchField({label:'Research title'},custom),'thesis');custom[0].value='';assert.equal(matchField({label:'Research title'},custom),'');});

test('matches first and last names independently',()=>{assert.equal(matchField({label:'First Name *',autocomplete:'given-name'},fields),'name.first');assert.equal(matchField({label:'Last Name *',autocomplete:'family-name'},fields),'name.last');assert.equal(matchField({label:'Full name'},fields),'name.english');});
