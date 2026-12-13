/* Injected only after a user requests a scan. */
(() => {
  const forbidden = /password|passcode|one.?time|\botp\b|credit.?card|card.?number|cvv|cvc|security.?code|captcha/i;
  function describe(el) {
    const labels = Array.from(el.labels || []).map(x => x.innerText.trim()).join(' ');
    const aria = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map(id => document.getElementById(id)?.innerText || '').join(' ');
    const context = el.closest('fieldset')?.querySelector('legend')?.innerText || el.closest('section')?.querySelector('h1,h2,h3,h4,h5,h6')?.innerText || '';
    return { label: labels || el.getAttribute('aria-label') || aria.trim() || el.placeholder || el.name || el.id || 'Unlabelled field', context, name: el.name || el.id, placeholder: el.placeholder, autocomplete: el.autocomplete, type: el.type, value: el.tagName === 'SELECT' && el.value ? (el.selectedOptions[0]?.textContent.trim() || el.value) : el.value, options: el.tagName === 'SELECT' ? Array.from(el.options).map(o => ({value:o.value,text:o.textContent.trim()})) : [] };
  }
  function elements() { return Array.from(document.querySelectorAll('input, textarea, select')).filter(el => {
    const d = describe(el);
    return !el.disabled && !el.readOnly && el.getClientRects().length && !['hidden','password','file','checkbox','radio','submit','button','reset','image','color','range'].includes(el.type) && !forbidden.test([d.label,d.name,d.autocomplete,d.placeholder].join(' '));
  }); }
  window.__formFiller = {
    scan() { return elements().map((el, index) => ({...describe(el), index})); },
    responsibilities() {
      const headingPattern = /^(?:job\s+)?(?:key\s+|main\s+)?(?:roles?\s+(?:and|&)\s+)?responsibilit(?:y|ies)(?:\s+(?:and|&)\s+(?:duties|tasks))?\s*:?(?:\s*)$/i;
      const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,strong,b,[role="heading"]'));
      const heading = headings.find(el => el.getClientRects().length && headingPattern.test(el.innerText.trim()));
      if (!heading) return '';
      const container = heading.closest('h1,h2,h3,h4,h5,h6,[role="heading"]') || heading.parentElement;
      const lines = [];
      for (let node = container.nextElementSibling; node; node = node.nextElementSibling) {
        if (node.matches('h1,h2,h3,h4,h5,h6,[role="heading"]') || node.querySelector('h1,h2,h3,h4,h5,h6,[role="heading"]')) break;
        const text = (node.innerText || '').trim();
        if (text) lines.push(text);
      }
      return lines.join('\n\n');
    },
    fill(items, overwrite) { const els = elements(); return items.map(item => {
      const el = els[item.index];
      if (!el || JSON.stringify([describe(el).label, describe(el).name, describe(el).type]) !== item.signature) return {ok:false, reason:'Field changed; scan again.'};
      if (el.value && !overwrite) return {ok:false, reason:'Already has a value.'};
      let value = item.value;
      if (el.tagName === 'SELECT') { const option = Array.from(el.options).find(o => o.value.toLowerCase() === value.toLowerCase() || o.textContent.trim().toLowerCase() === value.toLowerCase()); if (!option) return {ok:false,reason:'No matching dropdown option.'}; value = option.value; }
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));
      return {ok:el.value === value, reason:el.value === value ? '' : 'This control rejected the value.'};
    }); }
  };
})();
