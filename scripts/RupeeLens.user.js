// ==UserScript==
// @name         RupeeLens
// @namespace    https://github.com/adish08/scriptnest/rupeelens
// @version      1.6
// @description  USD and EUR to INR, inline in text and beside plan billing periods. Alt+Shift+R for settings.
// @author       Adish08
// @license      MIT
// @homepageURL  https://github.com/Adish08/ScriptNest
// @supportURL   https://github.com/Adish08/ScriptNest/issues
// @updateURL    https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/RupeeLens.user.js
// @downloadURL  https://raw.githubusercontent.com/Adish08/ScriptNest/main/scripts/RupeeLens.user.js
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PGNsaXBQYXRoIGlkPSJ0Ij48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNiIvPjwvY2xpcFBhdGg+PGcgY2xpcC1wYXRoPSJ1cmwoI3QpIj48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iMjEuNCIgZmlsbD0iI0ZGOTkzMyIvPjxyZWN0IHk9IjIxLjQiIHdpZHRoPSI2NCIgaGVpZ2h0PSIyMS4yIiBmaWxsPSIjRkZGRkZGIi8+PHJlY3QgeT0iNDIuNiIgd2lkdGg9IjY0IiBoZWlnaHQ9IjIxLjQiIGZpbGw9IiMxMzg4MDgiLz48L2c+PGcgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMDAwMDgwIiBzdHJva2Utd2lkdGg9IjIuOSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjYgMjQuNWgxMiIvPjxwYXRoIGQ9Ik0yNiAyOWgxMiIvPjxwYXRoIGQ9Ik0yNy41IDI0LjVIMzFhNC41IDQuNSAwIDAgMSAwIDloLTQuNWw4LjUgNyIvPjwvZz48L3N2Zz4=
// @match        *://*/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.registerMenuCommand
// @grant        GM_addValueChangeListener
// @grant        GM.addValueChangeListener
// @noframes
// @connect      api.frankfurter.dev
// @connect      cdn.jsdelivr.net
// ==/UserScript==

(() => {
  'use strict';

  const ROUND_FROM = 1000; // Keep smaller purchases readable at their original precision.
  const HOUR = 3600000;
  const CACHE = 'rb_reference_v2';
  const defaults = {
    enabled: true, displayMode: 'auto',
    layout: 'smart',
    badgeScale: 0.85, badgeOpacity: 0.72, stalenessHours: 6,
    disabledHosts: ['paypal.com','stripe.com','checkout.stripe.com','pay.google.com',
      'razorpay.com','cashfree.com','paytm.com','onlinesbi.sbi','netbanking.hdfcbank.com',
      'icicibank.com','axisbank.com','chase.com','bankofamerica.com','wellsfargo.com']
  };
  const api = typeof GM === 'object' ? GM : {};
  const read = typeof GM_getValue === 'function' ? GM_getValue : api.getValue?.bind(api);
  const save = typeof GM_setValue === 'function' ? GM_setValue : api.setValue?.bind(api);
  const menu = typeof GM_registerMenuCommand === 'function' ? GM_registerMenuCommand : api.registerMenuCommand?.bind(api);
  const request = typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : api.xmlHttpRequest?.bind(api);

  const whole = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 0});
  const paise = new Intl.NumberFormat('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const compact = new Intl.NumberFormat('en-IN', {maximumFractionDigits: 1});
  const preciseRate = new Intl.NumberFormat('en-IN', {maximumSignificantDigits: 7});
  const detailedINR = value => value > 0 && value < 1 ? '₹' + preciseRate.format(value) : '₹' + paise.format(value);

  // Round only the final display. A remainder of exactly 50 stays down.
  function roundHundreds(value) {
    const lower = Math.floor(value / 100) * 100;
    return value - lower > 50 + 2 * Number.EPSILON * value ? lower + 100 : lower;
  }
  function inr(value, mode) {
    if (mode === 'full') return detailedINR(value);
    if (value < 0.005) return detailedINR(value);
    if (value < 100) return '₹' + paise.format(value);
    if (value < ROUND_FROM) return '₹' + whole.format(value);
    const rounded = roundHundreds(value);
    if ((mode !== 'short' && rounded < 10000000) || rounded < 100000) return '₹' + whole.format(rounded);
    // Short mode abbreviates directly from the raw amount to avoid double rounding.
    const crore = value >= 9995000;
    return '₹' + compact.format(value / (crore ? 10000000 : 100000)) + (crore ? ' crore' : ' lakh');
  }

  function parseAmount(raw, currency) {
    raw = raw.replace(/(\d)\s*([.,])\s*(?=\d)/g,'$1$2');
    let s = raw.replace(/[\s'’]/g, '');
    const dot = s.lastIndexOf('.'), comma = s.lastIndexOf(',');
    if (dot >= 0 && comma >= 0) {
      s = dot > comma ? s.replace(/,/g,'') : s.replace(/\./g,'').replace(',','.');
    } else if (comma >= 0) {
      s = (!s.startsWith('0,') && /^\d{1,3}(?:,\d{3})+$/.test(s)) || s.indexOf(',') !== comma ? s.replace(/,/g,'') : s.replace(',','.');
    } else if (dot >= 0 && (s.indexOf('.') !== dot || (currency==='EUR' && !s.startsWith('0.') && /^\d{1,3}\.\d{3}$/.test(s)))) {
      s = s.replace(/\./g,'');
    }
    return Number(s);
  }

  // Only two sources. A bare $ means USD unless marked as another dollar.
  const codes=['USD','EUR'];
  const currencyTag=v=>String(v||'').trim().toUpperCase();
  const factors={k:1e3,thousand:1e3,m:1e6,mn:1e6,million:1e6,b:1e9,bn:1e9,billion:1e9,t:1e12,tn:1e12,trillion:1e12};
  const billing=/^\s*(?:(?:\/\s*|per\s+)(?:user|seat|item|unit|person|token|mois|month|mo|mth|year|yr|annum|day|week|wk|hour|hr|minute|min|kg|lb|gb|kwh|h|m|y)s?\b\.?|(?:billed\s+)?(?:monthly|yearly|annually|weekly|daily|hourly)\b)/i;
  const periodLabel=/^(?:(?:\/\s*|per\s+|for\s+(?:the\s+)?|first\s+)?(?:mois|month|mo|mth|year|yr|annum|day|week|wk|hour|hr)s?\.?|(?:billed\s+)?(?:monthly|yearly|annually|weekly|daily|hourly))$/i;
  const hint=/[$€]|USD|EUR|\b(?:dollars?|bucks?)\b/i;
  const onlySign=/^(?:US\s*\$|USD|EUR|[$€]|dollars?|euros?)$/i;
  const number=String.raw`(?:\d{1,3}(?:,\d{2})+,\d{3}(?:\.\d+)?|\d{1,3}(?:[., '’\u00a0\u202f]\d{3})+(?:[.,]\d+)?|\d{1,16}(?:[ \t]?[.,][ \t]?\d{1,12})?|[.,]\d{1,12})`;
  const marker=String.raw`(?:U\.?S\.?\s?\$|USD\s?\$?|EUR\s?€?|[$€])`;
  const token=String.raw`(${marker})?\s{0,2}(${number})((?:[ \u00a0]?(?:thousand|million|billion|trillion|mn|bn|tn)(?![a-z]))|(?:(?:k|m|b|t)(?![a-z&/]|-[a-z])))?(?:\s*(USD|EUR|US dollars?|dollars?|euros?|bucks?|[$€])(?![a-z0-9]|\s*\d))?(?![a-z0-9]|[.,]\d)`;
  const firstPrice=new RegExp(String.raw`(?<!\w)(?:(?<!\d[.,])|(?=[$€a-z]))(?=\S)`+token,'gi');
  const rangePrice=new RegExp(String.raw`\s*(?:[–—-]|to\b)\s*`+token,'iy');
  function currencyOf(token){
    if(!token)return '';
    return /^(?:€|eur)/i.test(token)?'EUR':'USD';
  }
  function parse(text,allowDollar=true){
    if(!/\d/.test(text)||!hint.test(text))return [];
    const results=[];
    firstPrice.lastIndex=0;
    let m;
    while((m=firstPrice.exec(text))){
      const start=m.index;
      let end=firstPrice.lastIndex;
      const pre=currencyOf(m[1]),post=currencyOf(m[4]);
      if(pre&&post&&pre!==post)continue;
      rangePrice.lastIndex=end;
      const n=rangePrice.exec(text);
      const other=n&&currencyOf(n[1]||n[4]);
      const code=pre||post||other;
      if(!code)continue;
      const pair=n&&(!other||code===other)&&!/^\s*%/.test(text.slice(rangePrice.lastIndex,rangePrice.lastIndex+5));
      if(pair)end=firstPrice.lastIndex=rangePrice.lastIndex;
      const before=text.slice(Math.max(0,start-30),start);
      const after=text.slice(end,end+32);
      // Avoid treating foreign dollar prices, existing equivalents and refunds as purchases.
      if(code==='USD' && (
          (!pre && /[a-z]\$\s*$/i.test(before)) ||
          (!allowDollar && !/USD|US\s*\$|US dollars?/i.test(text.slice(start,end))) ||
          /\b(?:CA|AU|SG|NZ|HK|MX|CAD|AUD|SGD|NZD|HKD|MXN)\s*$/i.test(before)||
          /^\s*(?:CAD|AUD|SGD|NZD|HKD|MXN)\b/i.test(after)))continue;
      if(/(?:(?:^|[\s:,([])[-−–—]|\b(?:minus|negative)\s+)$/i.test(before) ||
         /(?:₹|INR\s*)[\d.,]+\s*\(\s*$/i.test(before) ||
         (/^\$\d\b/.test(m[0])&&/regex|capture|replace|placeholder|shell|groups?\b/i.test(text.slice(Math.max(0,start-50),end+45))))continue;
      const amount=parseAmount(m[2],code)*(factors[(m[3]||(pair&&n[3])||'').trim().toLowerCase()]||1);
      const until=pair?parseAmount(n[2],code)*(factors[(n[3]||'').trim().toLowerCase()]||1):undefined;
      if(!Number.isFinite(amount)||(!amount&&!until)||(pair&&!Number.isFinite(until)))continue;
      for(let i=0;i<3;i++){
        const suffix=billing.exec(text.slice(end,end+48));
        if(!suffix)break;
        end+=suffix[0].length;
      }
      const bracket=/[([]\s*(?:approx\.?\s*)?$/i.test(before)&&/^\s*[)\]]/.exec(text.slice(end,end+5));
      if(bracket)end+=bracket[0].length;
      firstPrice.lastIndex=end;
      if(/^\s*[([≈~=:·|\-/]*\s*(?:(?:approx\.?|approximately|about|around|roughly)\s*)?(?:₹|INR\b|Rs\.?\s*\d|[\d., ]+\s*INR\b)/i.test(text.slice(end,end+48)))continue;
      results.push({start,end,code,amount,until});
    }
    return results;
  }

  function describe(item,rates,options){
    const rate=rates.toInr[item.code];
    if(!valid(rate))return;
    const values=item.until==null?[item.amount]:[item.amount,item.until];
    const converted=values.map(x=>x*rate);
    if(!converted.every(Number.isFinite))return;
    const exact=converted.map(v=>inr(v,'full'));
    let parts=converted.map(v=>inr(v,options.displayMode));
    if(parts.length===2 && parts[0]===parts[1] && converted[0]!==converted[1])parts=exact;
    const date=rates.dates?.[item.code]||'';
    const note=rates.stale||Date.now()-Date.parse(date)>4*24*HOUR?' · stale':'';
    const full=exact.join('–');
    const metadata='1 '+item.code+' ≈ INR '+preciseRate.format(rate)+' · '+date+' · '+rates.source+note;
    return {summary:parts.join('–')+note,full,metadata,title:full+' · '+metadata};
  }
  function json(url) {
    return new Promise((resolve,reject) => {
      if (!request) return reject(Error('Missing userscript request permission'));
      const fail = () => reject(Error('Request failed'));
      const pending = request({method:'GET', url, anonymous:true, timeout:8000,
        onerror:fail, ontimeout:fail, onabort:fail,
        onload(response) {
          if (response.status !== 200) return fail();
          try { resolve(JSON.parse(response.responseText)); } catch { fail(); }
        }});
      pending?.catch?.(fail);
    });
  }
  const valid = x => Number.isFinite(x) && x > 0;
  async function download() {
    // Both requests are fixed. No page content, prices or website URLs are sent.
    try {
      const quotes = codes.join(',');
      const rows = await json('https://api.frankfurter.dev/v2/rates?base=INR&quotes=' + quotes);
      const toInr = {INR:1}, dates = {};
      for (const r of rows) {
        if (r.base !== 'INR' || !codes.includes(r.quote) || !valid(r.rate)) continue;
        toInr[r.quote] = 1 / r.rate;
        dates[r.quote] = r.date;
      }
      if (valid(toInr.USD) && valid(toInr.EUR)) return {source:'Frankfurter', toInr, dates, at:Date.now()};
    } catch { /* Try the second independent source. */ }
    const data = await json('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json');
    const toInr = {INR:1}, dates = {INR:data.date};
    for (const code of codes) {
      const quote = data.inr?.[code.toLowerCase()];
      if (valid(quote)) { toInr[code] = 1 / quote; dates[code] = data.date; }
    }
    if (!valid(toInr.USD) || !valid(toInr.EUR)) throw Error('Invalid rate table');
    return {source:'Currency API', toInr, dates, at:Date.now()};
  }

  const site=location.hostname.toLowerCase().replace(/\.$/,'');
  const siteKey='rb_site_v3_'+site;
  const listen=typeof GM_addValueChangeListener==='function'?GM_addValueChangeListener:api.addValueChangeListener?.bind(api);
  const blockedPath=()=>/(?:^|\/)(?:checkout|payments?|pay|netbanking|onlinebanking|banking|transfer|transactions?|card-details)(?:\/|$)/i.test(location.pathname);
  const matches=rule=>{
    const name=String(rule).trim().toLowerCase().replace(/^\*\./,'').replace(/\.$/,'');
    return name && (site===name || site.endsWith('.'+name));
  };
  const safeRead=async(k,d)=>{try{return (await read?.(k,d))??d;}catch{return d;}};
  const write=async(k,v)=>{try{if(!save)return false; await save(k,v);return true;}catch{return false;}};
  const optDefaults={mode:'inherit',digits:'inherit',enabled:'inherit'};
  let base, prefs, settings, paused=false, engine, rates, loading, retry=0;
  function configure(){
    settings={...base,layout:prefs.mode==='inherit'?base.layout:prefs.mode,
      displayMode:prefs.digits==='inherit'?base.displayMode:prefs.digits};

  }
  const enabled=()=>!paused && base.enabled && prefs.enabled!=='off' &&
    (prefs.enabled==='on'||(!base.disabledHosts.some(matches)&&!blockedPath()));
  function allowBareDollar(){
    const tag=document.querySelector('meta[property="product:price:currency"],meta[name="currency"],meta[property="og:price:currency"]');
    const declared=currencyTag(tag?.content);
    return declared?declared==='USD':!/[.](?:ca|au|nz|sg|hk|mx)$/.test(site);
  }
  const fresh=v=>v?.toInr && valid(v.at) && Date.now()-v.at < settings.stalenessHours*HOUR;
  function getRates(force=false){
    if (loading) return loading;
    if (!force && (fresh(rates)||Date.now()<retry)) return Promise.resolve(rates);
    loading=(async()=>{
      const cached=await safeRead(CACHE,null);
      if(!force && fresh(cached)) return cached;
      try{
        const data=await download();
        await write(CACHE,data);
        retry=0;
        return data;
      }catch{
        retry=Date.now()+300000;
        const prior=cached?.toInr?cached:rates;
        if(prior?.toInr && Date.now()-prior.at<168*HOUR)return {...prior,stale:true};
        return null;
      }
    })().then(next=>{
      const changed=next && (force || rates && (rates.at!==next.at || rates.stale!==next.stale));
      rates=next;
      if(changed)engine?.refresh();
      return next;
    }).finally(()=>{loading=null;});
    return loading;
  }

  const ignored='script,style,noscript,textarea,input,select,option,code,pre,kbd,samp,svg,canvas,math,title,head,template,iframe,[hidden],[inert],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"]),[role="textbox"],[data-rb],del,s,strike,.sr-only,.visually-hidden,.screen-reader-only,.screen-reader-text,.a-text-price,.old-price,.original-price,.was-price,.compare-at-price,[data-price-type="oldPrice"]';
  const priceBox='.a-price,.price-current,.priceView-hero-price,.priceView-customer-price,.x-price-primary,.s-item__price,[data-automation-id="product-price"],.rc-prices-fullprice,[itemprop="price"],[data-price],.amount,.price,.product-price,.card-price,.money,[class*="price" i]';
  const controlSelector='button,label,summary,[role="button"],[role="menuitem"],[role="tab"],nav,[role="navigation"],[role="toolbar"],[role="menu"]';
  const fraction='sup,.a-price-fraction,.fraction,.cents,[class*="fraction" i],[class*="cents" i]';
  const own='[data-rb="1"]';
  const struck='del,s,strike,.line-through,.old-price,.original-price,.was-price,.compare-at-price';
  const itemPrice='[itemprop="price"],[data-price][data-currency]';
  function moneyCode(el){
    return currencyTag(el.getAttribute('data-currency')||el.getAttribute('data-price-currency')||
      el.querySelector(':scope > [itemprop="priceCurrency"]')?.getAttribute('content')||
      el.querySelector(':scope > [itemprop="priceCurrency"]')?.textContent?.trim());
  }

  // Only inspect a few fragments here. Pricing rows can sit next to entire lists.
  function isPeriod(el){
    if(!el || el.childNodes.length>8 || el.matches(ignored+','+controlSelector))return false;
    let text='',left=12;
    function readLabel(parent,depth){
      for(const c of parent.childNodes){
        if(--left<0)return false;
        if(c.nodeType===3){
          if(c.length>52)return false;
          text+=c.data;
        }else if(c.nodeType===1 && !c.matches(ignored+','+struck)){
          if(!depth||!readLabel(c,depth-1))return false;
        }
      }
      return true;
    }
    if(!readLabel(el,2))return false;
    text=text.trim();
    return text.length<48 && (periodLabel.test(text)||/^(?:\/|per\s).{1,18}\/(?:mo|month|yr|year)\.?$/i.test(text));
  }
  // Pick a small, stable host for a split expression. Do not join adjacent product cards.
  function rootFor(node){
    let el=node.parentElement;
    if(!el)return;
    const value=node.data.trim();
    if(value.length>130)return el;
    const standalone=onlySign.test(value);
    for(let i=0;i<4 && el.parentElement;i++){
      // A price may have an extra styling wrapper before its billing sibling.
      let unitHost=el;
      for(let j=0;j<3 && unitHost.parentElement && unitHost.parentElement!==document.body;j++){
        const row=unitHost.parentElement;
        if(row.childNodes.length>12 || unitHost.nextSibling?.data?.trim())break;
        if(unitHost.matches('article,li,section,td,th,button,a'))break;
        const sibling=unitHost.nextElementSibling;
        if(isPeriod(sibling) || (sibling?.matches(struck) && isPeriod(sibling.nextElementSibling)))return row;
        if(row.childElementCount!==1 || row.childNodes.length>3 || /^(?:ARTICLE|LI|TD|SECTION|P)$/.test(row.tagName))break;
        unitHost=row;
      }
      if(el.matches('.a-price') || el.matches(itemPrice))break;
      const par=el.parentElement;
      if(par===document.body || par.childElementCount>12 || par.childNodes.length>28 ||
        /^(?:UL|OL|TR|TABLE|TBODY|FORM|MAIN|ARTICLE|BODY)$/.test(par.tagName) ||
        /^(?:P|LI|TD|TH|SECTION|A|BUTTON|H[1-6])$/.test(el.tagName) || (el.tagName==='DIV' && !(standalone && par.matches(priceBox))))break;
      const next=el.nextElementSibling;
      const text=el.nextSibling?.nodeType===3?el.nextSibling.data.trimStart():'';
      // Do not treat the next bold price as a continuation across a comma.
      const previous=el.previousSibling;
      const prev=previous?.nodeType===3?previous.data.slice(-64):
        previous?.nodeType===1 && !previous.childElementCount ? previous.textContent.slice(-64):'';
      const leading=/[([]\s*$/.test(prev) && /^\s*[)\]]/.test(text);
      const rangeEnd=/^\s*[–—-]/.test(value) && /\d\s*$/.test(prev);
      const adjacent=next && !text && (next.matches(fraction) || (!next.childElementCount &&
        /^(?:[.,]\d|\/(?!\/)|per\s|[–—-]|\(?₹|[A-Z]{3}\b)/.test(next.textContent.trim())));
      if(!standalone && !leading && !rangeEnd && !adjacent && !/^(?:\/|per\b|[–—-]|[.,]\d|\(?₹)/.test(text) &&
        !(par.matches(priceBox)&&!el.matches(priceBox)))break;
      el=par;
      if(el.matches(priceBox)||!standalone || el.childElementCount>1)break;
    }
    return el;
  }

  // This only runs near the viewport. Map fragment offsets back to the original nodes.
  function extract(el,local){
    const scope=el.closest('[data-currency],[data-price-currency]');
    const currency=(scope && currencyTag(scope.dataset.currency||scope.dataset.priceCurrency))||
      (el.matches(itemPrice) && (moneyCode(el)||moneyCode(el.parentElement||el))) || '';
    if(currency && !codes.includes(currency))return [];
    const readPrices=raw=>parse(raw,currency?currency==='USD':local);
    if(el.childElementCount>=2 && el.childElementCount<=4 && el.firstElementChild?.getAttribute('aria-hidden')==='true'){
      const twin=el.querySelector(':scope > .sr-only,:scope > .visually-hidden,:scope > .screen-reader-only');
      const visual=el.firstElementChild;
      if(twin && visual.textContent.trim()===twin.textContent.trim() && visual.getClientRects().length &&
        getComputedStyle(visual).visibility==='visible'){
        const hit=readPrices(visual.textContent.trim());
        if(hit.length===1)return [{price:hit[0],anchor:el,standalone:true}];
      }
    }
    if(el.matches('.a-price')){
      const raw=el.querySelector('.a-offscreen')?.textContent.trim();
      const hit=raw && readPrices(raw);
      if(hit?.length===1)return [{price:hit[0],anchor:el,standalone:true}];
    }
    const output=[];
    if(el.childNodes.length===1 && el.firstChild.nodeType===3){
      const node=el.firstChild, raw=node.data;
      if(currency && /^\s*\d[\d., '’\u00a0\u202f]*\s*$/.test(raw)){
        const price=readPrices(currency+' '+raw.trim())[0];
        return price?[{price,anchor:el,standalone:true}]:[];
      }
      const found=readPrices(raw);
      for(const price of found){
        const only=found.length===1&&!raw.slice(0,price.start).trim()&&!raw.slice(price.end).trim();
        output.push({price,anchor:node,offset:price.end,standalone:only});
      }
      return output;
    }
    const fragments=[];
    let value='',count=0,unsafe=false;
    function collect(parent,depth){
      for(let child=parent.firstChild;child;child=child.nextSibling){
        if(++count>44 || depth>6 || value.length>512){unsafe=true;return;}
        if(child.nodeType===1){
          if(child.matches(ignored))continue;
          if(child.matches(struck) || child.style?.textDecorationLine==='line-through' ||
            (!child.childElementCount && child.childNodes.length<=4 && hint.test(child.textContent) &&
              getComputedStyle(child).textDecorationLine.includes('line-through')))continue;
          const isShortPriceP=child.matches('p') && el.childElementCount<=5 && child.childNodes.length<=8 &&
            child.childElementCount<=3 && child.textContent.length<=48 && hint.test(child.textContent);
          if(child.matches('br,hr,button,li,article,section,table,nav,form')||child.matches('p')&&!isPeriod(child)&&!child.matches(priceBox)&&!isShortPriceP||child.matches('a')&&parent!==el){unsafe=true;return;}
          collect(child,depth+1);
          if(unsafe)return;
          continue;
        }
        if(child.nodeType!==3||!child.data.trim())continue;
        const s=child.data.trim(), prev=value.slice(-1);
        let join=' ';
        if(!value)join='';
        else if(/\d/.test(prev)&&/^\d/.test(s)){
          const holder=child.parentElement;
          if(/^\d{2}$/.test(s) && (holder.matches(fraction) ||
            (holder.matches('small') && el.matches(priceBox) && !/[.,]\d+$/.test(value))))join='.';
          else if(/^\d{3}$/.test(s) && /[.,]$/.test(value))join='';
          else if(el.matches(priceBox)&&/^\d{1,3}$/.test(s))return void (unsafe=true);
          else join=' | ';
        }else if(/^[.,]\d|^\//.test(s) || (/\d[.,]$/.test(value)&&/^\d/.test(s)&&
          !/\s$/.test(fragments.at(-1)?.node.data||'') && !/^\s/.test(child.data)))join='';
        value+=join;
        const start=value.length;
        value+=s;
        fragments.push({node:child,start,end:value.length,lead:child.data.length-child.data.trimStart().length});
      }
    }
    if(el.childNodes.length<=28)collect(el,0);else unsafe=true;
    if(unsafe){
      // Failing closed is safer than guessing which digit group represents cents.
      if(el.matches(priceBox)&&count<=44&&value.length<=512)return [];
      for(const node of el.childNodes){
        if(node.nodeType!==3 || !hint.test(node.data))continue;
        for(const price of readPrices(node.data))output.push({price,anchor:node,offset:price.end});
      }
      return output;
    }
    if(currency && /^\s*\d[\d., '’\u00a0\u202f]*\s*$/.test(value)){
      const price=readPrices(currency+' '+value.trim())[0];
      return price?[{price,anchor:el,standalone:true}]:[];
    }
    const found=readPrices(value);
    for(const price of found){
      const last=fragments.find(f=>f.end>=price.end);
      const first=fragments.find(f=>f.end>price.start);
      if(!last || !first)continue;
      const rest=value.slice(price.end).trim();
      if(found.length===1 && rest && periodLabel.test(rest)) {
        const label=fragments.at(-1).node.parentElement;
        if(label!==el && isPeriod(label)){
          output.push({price,anchor:label,period:true,standalone:true});
          continue;
        }
      }
      const only=found.length===1&&price.start===0&&price.end===value.length;
      const label=last.node.parentElement;
      if(first!==last && label!==el && isPeriod(label) && price.end===last.end){
        output.push({price,anchor:label,period:true,standalone:only});
        continue;
      }
      if(only){output.push({price,anchor:el,standalone:true});continue;}
      if(first.node.parentElement!==el && last===first && rootFor(first.node)!==el)continue;
      let anchor=last.node,offset=price.end-last.start+last.lead;
      if(offset>=anchor.data.trimEnd().length) {
        while(anchor.parentElement!==el && !anchor.nextSibling)anchor=anchor.parentElement;
      }
      output.push({price,anchor,offset});
    }
    return output;
  }
  function start(){
    const options=settings;
    const local=allowBareDollar();
    const records=new WeakMap(),badgeOwners=new WeakMap(),seenRoots=new WeakSet();
    const active=new Set(),work=new Set(),dirty=new Set(),pending=new Set();
    const trees=new Set(), savedRoots=new Set(), reveals=new Map();
    let stopped=false,scanId=0,frame=0,cursor=null,resizeTimer,waiting=false;
    const idle=window.requestIdleCallback?fn=>requestIdleCallback(fn,{timeout:230}):fn=>setTimeout(()=>fn({timeRemaining:()=>6}),16);
    const cancel=window.cancelIdleCallback?i=>cancelIdleCallback(i):i=>clearTimeout(i);
    const styleScale=Math.min(1,Math.max(.65,+options.badgeScale||.85));
    const opacity=Math.max(.55,Math.min(1,+options.badgeOpacity||.72));
    function paintSoon(){if(!frame && !stopped)frame=requestAnimationFrame(paint);}
    function schedule(el){if(!stopped && active.has(el)){work.add(el);paintSoon();}}
    const io=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
      for(const {target:el,isIntersecting} of entries){
        if(!records.has(el))continue;
        if(!el.isConnected){forget(el);continue;}
        if(isIntersecting){
          active.add(el);
          const rec=records.get(el);
          if(!rec.done || rec.width!==innerWidth || rec.stamp!==rates?.at || (rates && !fresh(rates) && Date.now()>=retry)) schedule(el);
        }else{unwatchReveal(el);active.delete(el);work.delete(el);pending.delete(el);}
      }
    },{rootMargin:'320px 60px'}):null;
    // visibility:hidden keeps the same intersection rectangle when revealed.
    // Listen only on the small ancestor chain of a hidden, nearby price.
    function unwatchReveal(el){
      reveals.get(el)?.disconnect();
      reveals.delete(el);
    }
    function watchReveal(el){
      if(reveals.has(el))return;
      const obs=new MutationObserver(()=>invalidate(el));
      for(let p=el;p;p=p.parentElement){
        obs.observe(p,{attributes:true,attributeFilter:['class','style']});
        if(getComputedStyle(p).visibility==='visible')break;
      }
      reveals.set(el,obs);
    }
    function watch(el){
      if(!el || records.has(el) || el.closest(ignored) || el.querySelector(':scope > '+own))return;
      records.set(el,{});
      if(io)io.observe(el);
      else{active.add(el);schedule(el);}
    }
    function undo(rec){
      if(!rec)return;
      if(rec.badges)for(const b of rec.badges)b.remove();
      // Only restore contiguous text that is still exactly as we left it.
      if(rec.splits)for(let i=rec.splits.length-1;i>=0;i--){
        const [left,right,head,tail]=rec.splits[i];
        if(left.nextSibling!==right)continue;
        if(left.data===head){
          left.appendData(right.data);
          right.remove();
        }else if(right.data===tail && left.data.endsWith(tail)){
          // The app wrote the complete sentence to its original text node.
          right.remove();
        }
      }
      rec.badges=rec.splits=rec.plans=rec.tips=null;
      rec.done=false;
    }
    function forget(el){
      unwatchReveal(el);undo(records.get(el));
      records.delete(el);
      io?.unobserve(el);active.delete(el);work.delete(el);dirty.delete(el);pending.delete(el);
    }
    function defer(el){
      pending.add(el);
      if(waiting)return;
      waiting=true;
      getRates().then(data=>{
        waiting=false;
        if(!stopped && data)for(const item of pending)schedule(item);
        pending.clear();
      });
    }
    function layout(el,plans){
      const css=getComputedStyle(el);
      if(css.visibility!=='visible'||css.opacity==='0'){watchReveal(el);return;}
      unwatchReveal(el);
      if(css.display==='none'||css.textDecorationLine.includes('line-through')||
        (!el.getClientRects().length && css.display!=='contents'))return;
      const boxed=el.matches(priceBox);
      const isLink=el.closest('a,[role="link"]');
      const size=parseFloat(css.fontSize)||16;
      const firstChildSize=el.firstElementChild?parseFloat(getComputedStyle(el.firstElementChild).fontSize)||0:0;
      const priceSize=Math.max(size,firstChildSize);
      const solo=plans.length===1 && plans[0].standalone;
      const period=plans.length===1 && plans[0].period;
      const card=period || (solo && (priceSize>=23 || boxed || /flex|grid/.test(css.display) ||
        el.matches('h1,h2,h3,h4,td,th') || el.closest('.product-card,.product-item,[itemtype*="Product"]')));
      const font=period ? Math.max(12,Math.min(16,parseFloat(getComputedStyle(plans[0].anchor).fontSize)||14)) :
        Math.max(12,Math.min(16,Math.round(size*styleScale)));
      const parent=el.parentElement;
      const pc=parent && getComputedStyle(parent);
      const clipped=s=>s && (s.overflowX==='hidden'||s.overflowX==='clip'||s.textOverflow==='ellipsis'||Number(s.webkitLineClamp)>0);
      const control=el.closest(controlSelector);
      const ctaControl=el.closest('button,label,[role="button"]');
      const ctaHost=ctaControl||isLink;
      const isNavControl=Boolean(el.closest('summary,[role="menuitem"],[role="tab"],nav,[role="navigation"],[role="toolbar"],[role="menu"]'));
      const ctaText=(ctaHost?.textContent||'').trim();
      const ctaInline=Boolean(ctaHost) && !isNavControl && options.layout!=='minimal' &&
        ctaText.length<=80 && /\b(?:buy|pay|enroll|enrol|join|subscribe|upgrade|get|start|book|order|checkout|purchase|claim|unlock|try|download|donate|add to cart)\b/i.test(ctaText);
      const hardClip=s=>s && (s.textOverflow==='ellipsis'||Number(s.webkitLineClamp)>0);
      const dense=/flex|grid/.test(css.display);
      const inRow=pc && /flex|grid/.test(pc.display) && !pc.flexDirection.startsWith('column');
      const hover=options.layout==='minimal'||isNavControl||(Boolean(control)&&!ctaInline)||css.display==='contents'||
        (isLink && !card && !ctaInline && options.layout!=='always')||css.position==='fixed'||
        (!card && !ctaInline && (dense||css.whiteSpace==='nowrap'||pc?.whiteSpace==='nowrap'))||
        (!period && (ctaInline ? hardClip(css) : clipped(css)))|| ((ctaInline ? hardClip(pc) : clipped(pc)) && (pc.whiteSpace==='nowrap'||Number(pc.webkitLineClamp)>0||pc.textOverflow==='ellipsis'))||
        (el.closest('td,th') && el.getBoundingClientRect().width<110 && options.layout!=='always')||
        (solo && size<11 && options.layout==='smart');
      // Avoid a new block or grid track. Check constrained lines before painting.
      let guard;
      if(!hover && (card || ctaInline || (solo && inRow))){
        const line=period || dense || !inRow ? el : parent;
        const rect=line.getBoundingClientRect();
        guard={line,height:rect.height,overflow:line.scrollWidth-line.clientWidth};
      }
      return {hover,card,period,font,guard,interactive:!isLink && !control};
    }
    function setup(el,rec){
      if(!el.isConnected || el.closest(ignored)){unwatchReveal(el);return;}
      const plans=rec.plans||extract(el,local);
      if(!plans.length){rec.done=true;rec.width=innerWidth;rec.stamp=rates?.at;return;}
      const shape=layout(el,plans);
      if(!shape)return;
      if(shape.hover || rec.passive){
        rec.tips=plans.map(p=>p.price);
        rec.width=innerWidth;rec.done=true;rec.stamp=rates?.at;rec.plans=null;
        return;
      }
      if(!rates || (!fresh(rates)&&Date.now()>=retry)){
        if(Date.now()>=retry){rec.plans=plans; defer(el);}
        return;
      }
      return {el,rec,shape,plans};
    }
    function render({el,rec,shape,plans}){
      rec.done=true;rec.stamp=rates.at;rec.width=innerWidth;rec.plans=null;
      rec.tips=null;rec.badges=[];
      for(let i=plans.length-1;i>=0;i--){
        const {anchor,offset,price,period}=plans[i];
        if(!anchor.isConnected || (el!==anchor && !el.contains(anchor)))continue;
        const info=describe(price,rates,options);
        if(!info)continue;
        const badge=document.createElement('span');
        badge.dataset.rb='1';
        badge.dataset.rbCurrency=price.code;
        badge.className='rb-badge';
        badge.style.cssText='all:unset;box-sizing:border-box;color:inherit;font-family:inherit;letter-spacing:normal;font-weight:400;font-style:normal;text-decoration:none;direction:ltr;unicode-bidi:isolate;vertical-align:baseline;'+
          'font-size:'+shape.font+'px;opacity:'+(period?1:opacity)+';'+
          (shape.card?'display:inline;line-height:1;white-space:nowrap;':
            'display:inline;line-height:inherit;white-space:normal;')+
          (shape.interactive?'cursor:pointer;':'pointer-events:none;');
        badge.textContent=' (≈\u00a0'+info.summary+')';
        badge.title=info.title;
        badge.setAttribute('aria-label',info.title);
        if(shape.interactive){badge.tabIndex=0;badge.setAttribute('role','button');badge.style.outline='revert';}
        badgeOwners.set(badge,{el,price});
        rec.badges.push(badge);
        if(period || anchor===el){
          anchor.append(badge);
        }else{
          if(anchor.nodeType===3 && offset>0 && offset<anchor.length){
            const right=anchor.splitText(offset);
            (rec.splits??=[]).push([anchor,right,anchor.data,right.data]);
          }
          anchor.after(badge);
        }
      }
    }
    function crowded({shape,rec}){
      const g=shape.guard;
      if(!g || !rec.badges?.length)return false;
      const r=g.line.getBoundingClientRect();
      if(r.height>g.height+0.5 || g.line.scrollWidth-g.line.clientWidth>g.overflow+1)return true;
      const b=rec.badges[0].getBoundingClientRect();
      return b.right>r.right+1 || b.left<r.left-1 || b.bottom>r.bottom+1;
    }
    function finish(batch){
      for(const entry of batch)render(entry);
      // Group each read/write pass. No intermediate layout reaches the screen.
      const tight=batch.filter(crowded);
      for(const {rec} of tight){
        const b=rec.badges[0];
        b.style.letterSpacing='-0.25px';
        b.textContent=b.textContent.replace('≈\u00a0','≈');
      }
      const narrow=tight.filter(crowded);
      for(const {rec} of narrow){
        const b=rec.badges[0];
        b.style.fontFamily='system-ui,sans-serif';
        b.style.fontSize='11px';
      }
      for(const {rec,plans} of narrow.filter(crowded)){
        undo(rec);
        rec.done=true;rec.tips=plans.map(p=>p.price);
      }
    }
    function paint(){
      frame=0;
      if(stopped)return;
      if(!enabled()){restart();return;}
      const until=performance.now()+5;
      // Reconcile a changed price in one frame. Removing badges for one
      // frame and adding them in the next makes animated prices oscillate.
      const batch=[],changed=[];
      for(const el of dirty){
        dirty.delete(el);work.delete(el);
        if(!el.isConnected || el.closest(ignored))forget(el);
        else{
          undo(records.get(el));
          if(active.has(el))changed.push(el);
        }
        if(changed.length>=48 || performance.now()>until)break;
      }
      for(const el of changed){
        const entry=setup(el,records.get(el));
        if(entry)batch.push(entry);
      }
      for(const el of work){
        work.delete(el);
        const rec=records.get(el);
        if(rec && active.has(el)){
          if(rec.done && (rec.width!==innerWidth||rec.stamp!==rates?.at||(rates&&!fresh(rates)&&Date.now()>=retry))){dirty.add(el);continue;}
          if(!rec.done){const entry=setup(el,rec);if(entry)batch.push(entry);}
        }
        if(batch.length>=64 || performance.now()>until)break;
      }
      finish(batch);
      observer.takeRecords();
      if(work.size||dirty.size)paintSoon();
    }
    function visit(node){
      if(node.nodeType===1){
        if(node.shadowRoot && !node.closest(ignored))observe(node.shadowRoot);
        if(node.getAttribute('itemprop')==='price'||node.hasAttribute('data-price')&&node.hasAttribute('data-currency')){
          if(!isPeriod(node.nextElementSibling))watch(node);
          else watch(node.parentElement);
        }
        if(node.getAttribute('class')?.includes('a-price')&&node.classList.contains('a-price'))watch(node);
        return;
      }
      if(node.nodeType!==3 || !node.parentElement || !node.data || node.length>200000)return;
      const s=node.data;
      if((!/\d/.test(s)&&s.length>20 || !hint.test(s)))return;
      if(!/\d/.test(s)&&!onlySign.test(s.trim()))return;
      const parent=node.parentElement;
      if(parent.closest(ignored)){
        if(parent.getAttribute('aria-hidden')==='true' && parent.nextElementSibling?.matches('.sr-only,.visually-hidden,.screen-reader-only'))watch(parent.parentElement);
        return;
      }
      const el=parent.closest('.a-price')||rootFor(node);
      watch(el);
    }
    const walkerFilter={acceptNode(n){
      if(n.nodeType===1 && (n.hasAttribute('data-rb')||/^(?:SCRIPT|STYLE|NOSCRIPT|PRE|CODE|TEXTAREA|SELECT|SVG|CANVAS|TEMPLATE|HEAD)$/i.test(n.tagName)))
        return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }};
    function enqueue(n){
      if(stopped || !n?.isConnected || trees.has(n.parentNode) || trees.has(n))return;
      trees.add(n);
      if(!scanId)scanId=idle(scan);
    }
    function scan(deadline){
      scanId=0;
      if(stopped)return;
      if(!enabled()){restart();return;}
      const stop=performance.now()+5;
      let count=0;
      while(trees.size||cursor){
        if(!cursor){
          const root=trees.values().next().value;
          trees.delete(root);
          if(!root.isConnected || walkerFilter.acceptNode(root)===NodeFilter.FILTER_REJECT){if(performance.now()>=stop)break;continue;}
          if(root.nodeType!==3)cursor=document.createTreeWalker(root,5,walkerFilter);
          visit(root);
        }else{
          const n=cursor.nextNode();
          if(n)visit(n);else cursor=null;
        }
        if(++count%48===0 && (performance.now()>=stop || deadline.timeRemaining()<1))break;
      }
      if(trees.size||cursor)scanId=idle(scan);
    }
    function invalidate(el){
      if(!records.has(el))return;
      dirty.add(el);pending.delete(el);paintSoon();
    }
    // A price may render before its billing label. Transfer ownership once,
    // otherwise both the standalone price and its row can acquire a badge.
    function latePeriod(label){
      const row=label?.parentElement, prev=label?.previousElementSibling;
      if(!row || row===document.body || records.has(row) || !records.has(prev) ||
         row.childNodes.length>12 || !isPeriod(label))return;
      const rec=records.get(prev);
      if(rec.badges?.length>1 || rec.splits?.length)return;
      const visible=active.has(prev);
      forget(prev);
      watch(row);
      if(visible && records.has(row)){active.add(row);schedule(row);}
    }
    const observer=new MutationObserver(list=>{
      if(stopped)return;
      if(blockedPath() && prefs.enabled!=='on'){restart();return;}
      for(const m of list){
        const node=m.target;
        const el=node.nodeType===1?node:node.parentElement;
        if(!el||el.hasAttribute('data-rb'))continue;
        if(m.type==='attributes' && /^(?:hidden|aria-hidden|contenteditable)$/.test(m.attributeName)){
          for(const badge of el.querySelectorAll(own)){
            const owner=badgeOwners.get(badge);
            if(owner)invalidate(owner.el);
          }
        }
        if(m.type==='characterData'){
          if(el.previousElementSibling && records.has(el.previousElementSibling))latePeriod(el);
          const hinted=hint.test(node.data);
          if(hinted)enqueue(node);
          else if(!records.has(el)&&!records.has(el.parentElement)&&!records.has(el.parentElement?.parentElement)&&
            !records.has(el.parentElement?.parentElement?.parentElement)&&!el.matches(priceBox))continue;
        }else if(m.type==='attributes'){
          enqueue(el);
        }else{
          for(const n of m.removedNodes){
            if(records.has(n))forget(n);
            const owner=badgeOwners.get(n);
            if(owner && owner.el.isConnected){
              // A repeating framework rewrite should not fight repeated reinsertion.
              const rec=records.get(owner.el);
              if(rec){
                // Replacing a label on billing changes also removes our badge.
                // Only repeated removal of the badge alone signals a conflict.
                if(!m.addedNodes.length && m.removedNodes.length===1){
                  const now=performance.now();
                  rec.rewrites=now-rec.lastRewrite<350?(rec.rewrites||0)+1:1;
                  rec.lastRewrite=now;
                  if(rec.rewrites>3)rec.passive=true;
                }
                invalidate(owner.el);
              }
            }
          }
          for(const n of m.addedNodes){
            if(n.nodeType===1)latePeriod(n);
            else if(n.nodeType===3 && n.length<52)latePeriod(el);
            if(n.nodeType===1 || n.nodeType===3 && (hint.test(n.data)))enqueue(n);
          }
        }
        let par=el;
        for(let i=0;par && i<6;i++,par=par.parentElement){
          if(records.has(par))invalidate(par);
          if(i<2 && !records.has(par) && par.childNodes.length<15 && par!==document.body &&
            (par.matches(priceBox)||par.firstElementChild && !par.firstElementChild.childElementCount &&
              onlySign.test(par.firstElementChild.textContent.trim())))enqueue(par);
        }
      }
      if(!io)for(const el of active)if(!el.isConnected)forget(el);
    });
    function observe(root){
      if(seenRoots.has(root))return;
      seenRoots.add(root);
      if(root!==document.body && typeof WeakRef==='function'){
        if(savedRoots.size%128===127)for(const ref of savedRoots)if(!ref.deref()?.host.isConnected)savedRoots.delete(ref);
        savedRoots.add(new WeakRef(root));
      }
      observer.observe(root,{subtree:true,characterData:true,childList:true,attributes:true,
        attributeFilter:['content','data-price','data-currency','data-price-currency','contenteditable','hidden','aria-hidden']});
      enqueue(root);
    }
    function refresh(){for(const el of active)invalidate(el);}
    function resize(){
      if(resizeTimer)clearTimeout(resizeTimer);
      resizeTimer=setTimeout(()=>{for(const el of active)if(records.get(el)?.width!==innerWidth)invalidate(el);},150);
    }
    function find(e){
      if(!active.size)return;
      for(const node of e.composedPath()){
        const badge=badgeOwners.get(node);
        if(badge)return {node,prices:[badge.price],badge:true};
        const rec=records.get(node);
        if(rec?.tips)return {node,prices:rec.tips};
      }
    }
    function stop(){
      stopped=true;observer.disconnect();io?.disconnect();
      for(const obs of reveals.values())obs.disconnect();
      reveals.clear();
      if(scanId)cancel(scanId);
      if(frame)cancelAnimationFrame(frame);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize',resize);
      for(const root of [document,...Array.from(savedRoots,ref=>ref.deref())]){
        if(!root)continue;
        for(const badge of root.querySelectorAll(own)){
          const entry=badgeOwners.get(badge);
          if(entry)undo(records.get(entry.el));
        }
      }
      active.clear();dirty.clear();work.clear();pending.clear();trees.clear();savedRoots.clear();cursor=null;
    }
    window.addEventListener('resize',resize,{passive:true});
    observe(document.body);
    return {stop,find,refresh,hasActive:()=>active.size>0};
  }
  // One transient, isolated surface for the whole page. No persistent toolbar or polling.
  let surface, tipId=0, hoverTimer, tipAnchor, panelOpen=false, lastFocus;
  function close(){
    tipId++;clearTimeout(hoverTimer);tipAnchor=null;
    surface?.remove();surface=null;
    if(panelOpen && lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    panelOpen=false;lastFocus=null;
  }
  function restart(){
    close();engine?.stop();engine=null;
    configure();
    if(enabled()&&document.body)engine=start();
  }
  function make(tag,parent,text){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    parent.append(el);
    return el;
  }
  function overlay(panel){
    surface=document.createElement('div');
    surface.dataset.rb='ui';
    surface.style.cssText='all:initial;position:fixed;z-index:2147483647;display:block;inset:0;pointer-events:none;';
    const root=surface.attachShadow({mode:'open'});
    make('style',root,`
      *{box-sizing:border-box}section{position:absolute;font:14px/1.5 system-ui,sans-serif;
      color-scheme:light dark; color:#1d332f;background:#fff;border-radius:16px;border:1px solid #cbdad6;
      box-shadow:0 8px 40px #071a2529;overflow-wrap:anywhere;text-align:left;direction:ltr}
      .tip{padding:12px 16px;max-width:min(360px,94vw);font-size:13px}
      .panel{width:min(376px,94vw);max-height:92vh;max-height:92dvh;overflow:auto;overscroll-behavior:contain;
      pointer-events:auto;top:4%;left:50%;transform:translateX(-50%);padding:20px}
      header,div{display:flex;align-items:center;gap:9px;justify-content:space-between}
      h1{font-size:19px;margin:0}label{margin:12px 0;display:flex;align-items:center;justify-content:space-between;gap:10px}
      input,button,select{font:inherit;min-width:0;padding:8px;border:1px solid #8da59e;background:transparent;
      color:inherit;border-radius:8px}button,select{cursor:pointer;white-space:nowrap}input{flex:1;width:0;font-size:16px}form select{flex:0 0 76px}form button{flex:none}form div{gap:6px}
      button:hover{background:#8cc2b533}button.primary{color:white;background:#146456;border-color:#146456;padding:8px 16px}
      aside{padding:10px 12px;background:#6cab9c20;border-radius:9px;margin-top:10px}
      strong{display:block;font-size:17px;font-variant-numeric:tabular-nums}
      small{display:block;font-size:12px;opacity:.84}hr{border:0;border-top:1px solid #8ca39966;margin:16px 0}
      form{margin:14px 0 0}@media(max-width:365px){form div{flex-wrap:wrap}form button{width:100%}}select{max-width:62%}footer{margin:14px 0 4px}
      @media(prefers-color-scheme:dark){section{background:#172321;color:#eef6f4;border-color:#425853}button.primary{background:#246f62}}
    `);
    const box=make('section',root);
    box.className=panel?'panel':'tip';
    box.setAttribute('role',panel?'dialog':'status');
    if(panel)box.setAttribute('aria-label','RupeeLens controls');
    document.documentElement.append(surface);
    return box;
  }
  async function tip(items,anchor,point,linger=4200){
    if(panelOpen||!enabled())return;
    close();
    const id=tipId;
    tipAnchor=anchor;
    const data=await getRates();
    if(!data||tipId!==id || !enabled() || !anchor?.isConnected)return;
    const entries=items.slice(0,4).map(p=>describe(p,data,settings)).filter(Boolean);
    if(!entries.length)return;
    const box=overlay(false);
    for(const info of entries){make('strong',box,info.full);make('small',box,info.metadata);}
    const r=anchor.getBoundingClientRect(),b=box.getBoundingClientRect();
    const x=point?.x??r.left,y=point?.y??r.top;
    box.style.left=Math.max(6,Math.min(innerWidth-b.width-6,x))+'px';
    box.style.top=Math.max(6,Math.min(innerHeight-b.height-6,y>b.height+12?y-b.height-9:(point?.y??r.bottom)+10))+'px';
    hoverTimer=setTimeout(close,linger);
  }
  function selected(){
    const s=window.getSelection();
    return s && !s.isCollapsed && s.rangeCount && s.toString().length<=160?s.toString().trim():'';
  }
  function command(btn,fn){btn.type='button';btn.addEventListener('click',fn);return btn;}
  function choices(parent,items,current,label){
    const select=make('select',parent);
    select.setAttribute('aria-label',label);
    for(const [v,caption] of items){const o=make('option',select,caption);o.value=v;}
    select.value=current;
    return select;
  }
  function controls(){
    const raw=selected();
    close();lastFocus=document.activeElement;panelOpen=true;
    const box=overlay(true);
    const header=make('header',box);
    make('h1',header,'RupeeLens');
    command(make('button',header,'Close'),close);
    const form=make('form',box),line=make('div',form);
    const input=make('input',line);
    input.placeholder='99.99 or €19/month';input.maxLength=160;
    input.setAttribute('aria-label','Amount or price');input.value=raw;
    const source=choices(line,codes.map(c=>[c,c]),'USD','Source currency');
    const go=make('button',line,'Convert');go.className='primary';go.type='submit';
    const result=make('aside',form,'Enter a price or select one on the page.');
    result.setAttribute('aria-live','polite');
    let serial=0;
    async function calculate(){
      const id=++serial;
      const s=input.value.trim();
      const explicit=parse(s);
      const hits=explicit.length?explicit: /^[\d.,'’\s]+$/.test(s)?parse(source.value+' '+s):[];
      if(!hits.length){result.textContent='Enter a USD or EUR price above zero.';return;}
      if(explicit.length)source.value=hits[0].code;
      result.textContent='Getting rates…';
      const data=await getRates();
      if(id!==serial||!box.isConnected)return;
      result.replaceChildren();
      for(const price of hits.slice(0,4)){
        const info=data&&describe(price,data,settings);
        if(info){make('strong',result,info.full);make('small',result,info.metadata);}
      }
      if(!result.childNodes.length)result.textContent='Rate unavailable. Please try again later.';
    }
    form.onsubmit=e=>{e.preventDefault();calculate();};
    source.onchange=()=>{if(input.value)calculate();};
    if(raw)calculate();
    box.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return;
      const controls=box.querySelectorAll('input,button,select');
      const end=controls.length-1;
      if(e.target===controls[e.shiftKey?0:end]){
        e.preventDefault();controls[e.shiftKey?end:0].focus();
      }
    });
    make('hr',box);
    make('strong',box,site||'This page');
    const msg=make('small',box,paused?'Paused for this tab.':enabled()?'Automatic conversion enabled.':'Automatic conversion off.');
    function field(label,items,value){
      const l=make('label',box,label);
      return choices(l,items,value,label);
    }
    const siteMode=field('This website',[['inherit','Default'],['on','Enable'],['off','Disable']],prefs.enabled);
    const mode=field('Placement',[['inherit','Default'],['smart','Smart'],['minimal','On demand'],['always','Always visible']],prefs.mode);
    const digits=field('Amounts',[['inherit','Default'],['auto','Rounded'],['full','Full precision'],['short','Lakh / crore']],prefs.digits);
    const global=field('All websites',[['on','Enabled'],['off','Disabled']],base.enabled?'on':'off');
    const globalMode=field('Default placement',[['smart','Smart'],['minimal','On demand'],['always','Always visible']],base.layout);
    const globalFormat=field('Default amounts',[['auto','Rounded'],['full','Full precision'],['short','Lakh / crore']],base.displayMode);
    const actions=make('div',box);
    command(make('button',actions,'Refresh rates'),async()=>{
      msg.textContent='Updating rates…';
      const data=await getRates(true);
      msg.textContent=data&&!data.stale?'Updated from '+data.source+'.':'Refresh failed. Check your connection.';
      if(input.value)calculate();
    });
    command(make('button',actions,'Apply'),async()=>{
      const next={mode:mode.value,digits:digits.value,enabled:siteMode.value};
      const changes={enabled:global.value==='on',layout:globalMode.value,displayMode:globalFormat.value};
      const updated={...base,...changes};
      const ok=await Promise.all([write(siteKey,next),write('rb_settings',updated)]);
      prefs=next;base=updated;paused=false;restart();
      if(!ok.every(Boolean))console.warn('RupeeLens settings are temporary. Userscript storage unavailable.');
    }).className='primary';
    make('small',make('footer',box),'Alt + Shift + R opens this calculator. Only USD and EUR are converted. Buttons and tight spaces use on-demand conversion.');
    input.focus();input.select();
  }
  function events(){
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape' && (surface||tipAnchor)){close();return;}
      if(!e.isTrusted||e.repeat)return;
      if(e.altKey&&e.shiftKey&&e.code==='KeyR'){e.preventDefault();if(panelOpen)close();else controls();return;}
      if(panelOpen || !engine || !['Enter',' '].includes(e.key))return;
      const hit=engine.find(e);
      if(hit?.badge){e.preventDefault();tip(hit.prices,hit.node);}
    },true);
    document.addEventListener('click',e=>{
      if(!e.isTrusted||!engine||panelOpen)return;
      const hit=engine.find(e);
      if(hit?.badge)tip(hit.prices,hit.node);
      else if(surface)close();
    },true);
    document.addEventListener('pointerover',e=>{
      if(!engine?.hasActive()||panelOpen||e.pointerType==='touch')return;
      const hit=engine.find(e);
      if(!hit || hit.badge || hit.node===tipAnchor)return;
      clearTimeout(hoverTimer);tipAnchor=hit.node;
      hoverTimer=setTimeout(()=>tip(hit.prices,hit.node),160);
    },{passive:true,capture:true});
    document.addEventListener('pointerout',e=>{
      if(tipAnchor && !panelOpen && e.pointerType!=='touch' && (!e.relatedTarget?.nodeType || !tipAnchor.contains(e.relatedTarget)))close();
    },{passive:true,capture:true});
    document.addEventListener('pointerdown',e=>{
      if(panelOpen){if(!e.composedPath().includes(surface))close();return;}
      if(!engine || e.pointerType!=='touch')return;
      const hit=engine.find(e);
      if(hit&&!hit.badge){
        clearTimeout(hoverTimer);
        hoverTimer=setTimeout(()=>tip(hit.prices,hit.node),380);
      }
    },{passive:true,capture:true});
    const release=()=>{if(!surface && !tipAnchor)clearTimeout(hoverTimer);};
    document.addEventListener('pointerup',release,true);
    document.addEventListener('pointercancel',release,true);
    // Leave the browser's native context menu and clipboard alone.
    document.addEventListener('contextmenu',e=>{
      if(!e.isTrusted||panelOpen||!engine||!enabled())return;
      const sel=selected();
      if(!sel)return;
      const hits=parse(sel);
      if(hits.length)tip(hits,e.target,{x:e.clientX-150,y:e.clientY},6500);
    },true);
    const navigation=()=>{if(Boolean(engine)!==enabled())restart();};
    window.addEventListener('popstate',navigation);
    window.addEventListener('pageshow',navigation);
    window.navigation?.addEventListener('currententrychange',navigation);
  }
  async function main(){
    if(window.top!==window.self)return;
    const [legacy,stored]=await Promise.all([safeRead('rb_settings',{}),safeRead(siteKey,{})]);
    base={...defaults,...legacy};
    if(!Array.isArray(base.disabledHosts))base.disabledHosts=defaults.disabledHosts;
    if(!valid(base.stalenessHours))base.stalenessHours=6;
    prefs={...optDefaults,...stored};
    restart();
    events();
    if(menu){
      menu('RupeeLens · Calculator & settings',controls);
      menu('Pause / resume this tab',()=>{paused=!paused;restart();});
    }
    if(listen){
      listen(CACHE,(_key,_old,next,remote)=>{
        if(remote&&fresh(next)&&(!rates || next.at>rates.at)){rates=next;retry=0;engine?.refresh();}
      });
      listen(siteKey,(_key,_old,next,remote)=>{if(remote){prefs={...optDefaults,...next};restart();}});
      listen('rb_settings',(_key,_old,next,remote)=>{if(remote&&next){base={...base,...next};restart();}});
    }
  }
  main().catch(error=>console.warn('RupeeLens could not start',error));
})();
