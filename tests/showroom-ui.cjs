// Run against a local production server: npm run start -- --port 3100
// No orders or payments: catalog failures/price changes are browser-only fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const WebSocket = require('next/dist/compiled/ws');
const origin = process.env.SHOWROOM_ORIGIN || 'http://127.0.0.1:3100';
const metaFixture = process.env.SHOWROOM_META_FIXTURE === '1';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'km-showroom-'));
const pause = ms => new Promise(r => setTimeout(r, ms));
async function until(check, message) { const end = Date.now() + 25000; while (Date.now() < end) { if (await check()) return; await pause(100); } throw Error(message); }
(async () => {
  const chrome = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-extensions', `--user-data-dir=${path.join(temp, 'chrome')}`, '--remote-debugging-port=9334', 'about:blank'], { stdio: 'ignore' });
  let socket;
  try {
    let target;
    await until(async () => { try { target = (await (await fetch('http://127.0.0.1:9334/json/list')).json()).find(p => p.type === 'page'); return !!target; } catch { return false; } }, 'Chrome unavailable');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { socket.once('open', r); socket.once('error', j); });
    let id = 0; const pending = new Map(); const errors = []; let catalogMode = 'live'; let fixture = []; let checkoutRequest; let variantCatalogRequests = 0;
    const send = (method, params = {}) => new Promise((resolve, reject) => { const seq = ++id; const timeout = setTimeout(() => { pending.delete(seq); reject(Error('CDP timeout: ' + method)); }, 30000); pending.set(seq, { resolve: value => { clearTimeout(timeout); resolve(value); }, reject: error => { clearTimeout(timeout); reject(error); } }); socket.send(JSON.stringify({ id: seq, method, params })); });
    socket.on('message', async raw => {
      const data = JSON.parse(raw);
      if (data.id) { const p = pending.get(data.id); pending.delete(data.id); data.error ? p.reject(Error(JSON.stringify(data.error))) : p.resolve(data.result); return; }
      if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text);
      if (data.method === 'Fetch.requestPaused') {
        const { requestId, request } = data.params;
        if (new URL(request.url).pathname === '/api/showroom/catalog' && !new URL(request.url).search) variantCatalogRequests++;
        if (request.url.includes('/api/checkout/create')) { checkoutRequest = JSON.parse(request.postData); await send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: Buffer.from(JSON.stringify({ url: `${origin}/checkout-test-intercepted` })).toString('base64'), responseHeaders: [{ name: 'Content-Type', value: 'application/json' }] }); }
        else if (request.url.includes('/api/order-by-sid?')) {
          assert.equal(new URL(request.url).searchParams.get('sid'), 'checkout-fixture');
          await send('Fetch.fulfillRequest', {
            requestId, responseCode: 200,
            body: Buffer.from(JSON.stringify({ ok: true, found: true,
              order: { name: '#QA-ORDINE', value: 122.50, currency: 'EUR', items: [{ title: 'KiloMystery Box', quantity: 1 }] }
            })).toString('base64'),
            responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
          });
        }
        else if (catalogMode === 'live') await send('Fetch.continueRequest', { requestId });
        else await send('Fetch.fulfillRequest', { requestId, responseCode: catalogMode === 'error' ? 503 : 200, body: Buffer.from(JSON.stringify(catalogMode === 'error' ? { error: 'Catalog unavailable' } : { variants: fixture })).toString('base64'), responseHeaders: [{ name: 'Content-Type', value: 'application/json' }] });
      }
    });
    const evaluate = async expression => { const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/showroom/catalog*' }, { urlPattern: '*/api/checkout/create*' }, { urlPattern: '*/api/order-by-sid?*' }] });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('km-newsletter-dismissed','1');localStorage.setItem('km-cookie-consent','reject');` });
    if (metaFixture) {
      await send('Network.enable');
      await send('Network.setBlockedURLs', { urls: ['*facebook.*/*', '*facebook.net/*', '*tiktok.com/*', '*googletagmanager.com/*', '*google-analytics.com/*'] });
      await send('Page.addScriptToEvaluateOnNewDocument', { source: `
        if (new URLSearchParams(location.search).has('meta-fixture')) {
          sessionStorage.removeItem('qa-meta-events');
          localStorage.removeItem('km-cookie-consent');
          localStorage.removeItem('km-cart-v1');
          document.cookie = 'km_cookie_consent=; Max-Age=0; Path=/';
        }
        window.fbq = (...args) => {
          const calls = JSON.parse(sessionStorage.getItem('qa-meta-events') || '[]');
          calls.push(args);
          sessionStorage.setItem('qa-meta-events', JSON.stringify(calls));
        };
      ` });
    }
    const click = text => evaluate(`Array.from(document.querySelectorAll('#prodotti button')).find(b => b.textContent.trim() === ${JSON.stringify(text)}).click()`);
    const ready = () => until(() => evaluate(`Array.from(document.querySelectorAll('#prodotti button')).some(b => b.textContent.includes('Aggiungi al carrello') && !b.disabled)`), 'Catalog did not load');
    const shot = async name => { const screenshot = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(temp, name), Buffer.from(screenshot.data, 'base64')); };
    const viewport = async (width, height, mobile) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: mobile }); };
    await viewport(1440, 1050, false);
    await send('Page.navigate', { url: `${origin}/it` }); await ready();
    assert.equal(await evaluate(`document.querySelectorAll('h1').length`), 1);
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
    const live = await (await fetch(`${origin}/api/showroom/catalog`)).json(); fixture = live.variants;
    const initial = fixture.find(v => v.kg === 1);
    assert.equal(await evaluate(`document.querySelector('[data-testid="showroom-price"]').textContent`), new Intl.NumberFormat('it', { style: 'currency', currency: 'EUR' }).format(initial.price));
    await evaluate(`document.querySelector('#prodotti').scrollIntoView({block:'start'})`); await pause(400);
    const sceneWheel = async deltaY => {
      const p = await evaluate(`(()=>{const r=document.querySelector('#prodotti [role="group"]').getBoundingClientRect();return {x:r.x+r.width*.7,y:r.y+r.height*.5}})()`);
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x:p.x, y:p.y, deltaX:0, deltaY });
      await pause(120);
    };
    const openState = () => evaluate(`document.querySelector('#prodotti button[aria-expanded]').getAttribute('aria-expanded')`);
    const sceneScroll = await evaluate('scrollY');
    await sceneWheel(95); await until(async () => await openState() === 'true', 'Wheel did not open the KiloMystery Box');
    await sceneWheel(95);
    assert.equal(await openState(), 'true', 'Trackpad inertia changed the open box');
    await shot('desktop-hero.png');
    await evaluate(`document.querySelector('#prodotti').scrollIntoView({block:'start'})`);
    await until(() => evaluate(`Array.from(document.querySelectorAll('#prodotti img')).some(image => image.currentSrc.includes('Scatola_misteriosa_neon_Kilo.png') && new URL(image.currentSrc).searchParams.get('width') === '240' && image.naturalWidth > 0)`), 'Updated Shopify image did not load in the browser');
    await evaluate(`document.querySelector('#prodotti details summary').click()`);
    assert.ok(await evaluate(`document.querySelector('#prodotti details p').textContent.trim().length > 20`));
    await evaluate(`document.querySelector('#prodotti details summary').click()`);
    await shot('desktop-showroom.png');
    await pause(700); await sceneWheel(95);
    await until(() => evaluate(`scrollY > ${sceneScroll + 10}`), 'Wheel trapped page at final step');
    await evaluate(`document.querySelector('#prodotti').scrollIntoView({block:'start'})`); await pause(400);
    await sceneWheel(-95); await until(async () => await openState() === 'false', 'Reverse wheel did not close the box');
    console.log('PASS wheel: opening, reverse scrolling, inertia guard and page-scroll release.');
    const soldWeight = fixture.find(v => !v.available);
    if (soldWeight) assert.equal(await evaluate(`document.querySelector('#prodotti button[aria-label="${soldWeight.kg} kg — Non disponibile"]').disabled`), true);
    await evaluate(`document.querySelector('#prodotti button[aria-label^="3 kg"]').click()`);
    const chosen = fixture.find(v => v.kg === 3);
    assert.equal(await evaluate(`document.querySelector('[data-testid="showroom-price"]').textContent`), new Intl.NumberFormat('it', { style: 'currency', currency: 'EUR' }).format(chosen.price));
    await click('Scopri la box ＋');
    assert.equal(await evaluate(`document.querySelector('#prodotti button[aria-expanded]').getAttribute('aria-expanded')`), 'true');
    await click('Aggiungi al carrello↗');
    await until(() => evaluate(`document.querySelector('#prodotti [role="status"]').textContent.includes('Aggiunta al carrello')`), 'Add failed');
    const cart = await evaluate(`JSON.parse(localStorage.getItem('km-cart-v1'))`);
    const line = cart.find(v => v.shopifyId === chosen.id); assert.ok(line); assert.equal(line.weightKg, 3); assert.equal(line.pricePerKg * 3, chosen.price);
    console.log('PASS desktop: live prices, sold-out weights, opening, real variant ID and price in existing cart.');
    await send('Page.navigate', { url: `${origin}/it/cart` });
    await until(() => evaluate(`document.body.textContent.includes('Vai al checkout')`), 'Existing cart did not render');
    await until(() => evaluate(`Array.from(document.querySelectorAll('main button')).some(b=>b.textContent === 'Aggiungi 1 kg extra')`), 'Extra kg offer missing');
    await evaluate(`Array.from(document.querySelectorAll('main button')).find(b=>b.textContent === 'Aggiungi 1 kg extra').click()`);
    await until(() => evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).some(item=>item.shopifyId === '52089042993490' && item.pricePerKg === 21.90 && item.qty === 1)`), 'Extra kg did not reach the cart at €21.90');
    await until(() => evaluate(`document.querySelector('#storefront-cart').open`), 'Drawer did not open after adding extra');
    await evaluate(`document.querySelector('#storefront-cart [aria-label="Chiudi carrello"]').click()`);
    await evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Vai al checkout')).click()`);
    await until(() => !!checkoutRequest, 'Checkout request missing');
    assert.ok(checkoutRequest.items.some(i => i.shopifyId === chosen.id));
    assert.ok(checkoutRequest.items.some(i => i.shopifyId === '52089042993490'));
    console.log('PASS existing cart forwards selected Shopify variant to checkout endpoint (request intercepted; no order).');
    await until(() => evaluate(`location.pathname.includes('checkout-test-intercepted')`), 'Intercepted checkout navigation missing');
    await viewport(390, 844, true); await send('Page.navigate', { url: `${origin}/it` }); await ready();
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
    await shot('mobile-hero.png');
    await evaluate(`document.querySelector('#prodotti').scrollIntoView({block:'start'})`); await pause(350); await shot('mobile-showroom.png');
    const point = await evaluate(`(()=>{const r=document.querySelector('#prodotti [aria-label="LA COLLEZIONE"]').getBoundingClientRect();return {x:r.x+r.width*.7,y:r.y+r.height*.5}})()`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x, y: point.y }] });
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x - 100, y: point.y }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(350);
    assert.equal(await openState(), 'true', 'Swipe must open the box');
    await evaluate(`document.querySelector('#prodotti button[aria-label="KiloMystery Box"]').focus()`);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(async () => await openState() === "false", "Keyboard did not close the box");
    await evaluate(`document.querySelector('#prodotti [aria-busy]').scrollIntoView({block:'start'})`); await pause(350); await shot('mobile-details.png');
    console.log('PASS mobile: 390 px layout, touch swipe opens and keyboard closes the box.');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[class*="heroBoxFront"]')).animationName`), 'none');
    catalogMode = 'error'; await send('Page.reload');
    await until(() => evaluate(`document.querySelector('#prodotti [role="status"]').textContent.includes('catalogo non è disponibile')`), 'Error state missing');
    assert.equal(await evaluate(`document.querySelector('[data-testid="showroom-price"]').textContent`), '—');
    catalogMode = 'fixture'; await click('Riprova ↻'); await ready();
    fixture = fixture.map(v => ({ ...v, price: v.price + 1 }));
    const countBefore = await evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).reduce((s,v)=>s+v.qty,0)`);
    await click('Aggiungi al carrello↗');
    await until(() => evaluate(`document.querySelector('#prodotti [role="status"]').textContent.includes('Prezzo o disponibilità aggiornati')`), 'Stale-price check missing');
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).reduce((s,v)=>s+v.qty,0)`), countBefore);
    console.log('PASS reduced motion, unavailable-catalog retry and price-change protection.');
    for (const width of [360, 430, 768, 1024]) { await viewport(width, 900, width < 768); assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `Horizontal overflow at ${width}`); }
    assert.deepEqual(errors, []);
    for (const [lang, title] of [['en', 'Your next'], ['es', 'Tu próximo'], ['fr', 'Votre prochain'], ['de', 'Deine nächste']]) {
      const response = await fetch(`${origin}/${lang}`); assert.equal(response.status, 200);
      assert.ok((await response.text()).includes(title), `Missing ${lang} homepage copy`);
    }
    console.log('PASS translated homepage routes: EN, ES, FR, DE.');
    catalogMode = 'live';
    await viewport(390, 844, true);
    const publicRoutes = ['products', 'about', 'contact', 'faq', 'events', 'how-it-works', 'blog', 'press', 'policy/shipping', 'policy/returns', 'policy/privacy', 'policy/terms', 'pacchi-smarriti', 'mystery-box', 'pacchi-non-reclamati', 'resi-ecommerce', 'giacenze-ecommerce', 'pacchi-smarriti-poste', 'pacchi-smarriti-amazon'];
    for (const route of publicRoutes) {
      await send('Page.navigate', { url: `${origin}/it/${route}` });
      await until(() => evaluate(`location.pathname === '/it/${route}' && !!document.querySelector('.km-storefront main') && document.readyState === 'complete'`), `Route did not render: ${route}`);
      await evaluate(`window.scrollTo(0,0)`); await pause(150);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.km-storefront')).backgroundColor`), 'rgb(16, 16, 20)', route);
      assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `Mobile overflow: ${route}`);
      assert.equal(await evaluate(`!!document.querySelector('.km-footer') && !!document.querySelector('header button[aria-controls="site-explore"]')`), true, `Shared theme missing: ${route}`);
      if (route === 'faq') {
        await evaluate(`document.querySelector('#faq summary').click()`);
        assert.equal(await evaluate(`document.querySelector('#faq details').open`), true);
      }
      if (route === 'contact') assert.equal(await evaluate(`document.querySelector('main form').checkValidity()`), false);
      if (['products', 'about', 'faq', 'contact', 'policy/shipping'].includes(route)) await shot(`mobile-${route.replace('/', '-')}.png`);
    }
    await send('Page.navigate', { url: `${origin}/it/about` });
    await until(() => evaluate(`document.readyState === "complete" && !!document.querySelector('[data-storefront-page="about"]')`), 'About not ready');
    await evaluate(`document.querySelector('header button[aria-controls="site-explore"]').click()`);
    await until(() => evaluate(`!!document.querySelector('#site-explore a[href="/it/products"]')`), 'Explore menu did not open');
    await send('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
    await until(() => evaluate(`!document.querySelector('#site-explore')`), 'Escape did not close menu');
    await evaluate(`document.querySelector('header button[aria-label="Language"]').click()`);
    await until(() => evaluate(`!!document.querySelector('#site-languages a[href="/en/about"]')`), 'Language menu did not open');
    console.log('PASS shared premium design on 19 public routes; mobile menu, Escape and route-preserving language links.');
    await viewport(1440, 1050, false);
    for (const route of ['products', 'about', 'cart', 'events', 'blog', 'contact', 'policy/shipping']) {
      await send('Page.navigate', { url:`${origin}/it/${route}` });
      await until(() => evaluate(`location.pathname === '/it/${route}' && document.readyState === 'complete' && !!document.querySelector('main')`), route);
      assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `Desktop overflow: ${route}`);
      await evaluate(`window.scrollTo(0,0)`); await pause(150);
      await shot(`desktop-${route.replace('/', '-')}.png`);
    }
    await send('Page.navigate', { url: `${origin}/it/products#buy-premium-10` }); await ready();
    assert.equal(await evaluate(`document.querySelector('#prodotti button[aria-label^="10 kg"]').getAttribute('aria-pressed')`), 'true');
    await send('Page.navigate', { url: `${origin}/it/blog` });
    await until(() => evaluate(`!!document.querySelector('main article a[href*="/blog/"]')`), 'Blog list missing');
    const article = await evaluate(`document.querySelector('main article a[href*="/blog/"]').href`);
    await send('Page.navigate', { url: article });
    await until(() => evaluate(`document.readyState === 'complete' && !!document.querySelector('.km-storefront main')`), 'Article missing');
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true);
    console.log('PASS desktop pages, article layout and existing 10 kg product anchors.');
    await send('Page.navigate', { url: `${origin}/it/products` });
    await until(() => evaluate(`!!Array.from(document.querySelectorAll('#explorer-box button')).find(b=>b.textContent.trim() === 'Aggiungi Explorer Box' && !b.disabled)`), 'Explorer offer not loaded');
    await evaluate(`document.querySelector('#explorer-box').scrollIntoView({block:'start'})`);
    await until(() => evaluate(`document.querySelector('#explorer-box img').naturalWidth > 0`), 'Explorer image did not load');
    await evaluate(`Array.from(document.querySelectorAll('#explorer-box button')).find(b=>b.textContent.trim() === 'Aggiungi Explorer Box').click()`);
    await until(() => evaluate(`document.querySelector('#storefront-cart').open && JSON.parse(localStorage.getItem('km-cart-v1')).some(item=>item.shopifyId === '52089141363026' && item.weightKg === 16 && item.pricePerKg * 16 === 329.90)`), 'Explorer did not reach the drawer with the correct price and weight');
    await shot('desktop-explorer-drawer.png');
    assert.deepEqual(errors, []);
    console.log('PASS Shopify images and description, Explorer 15+1 kg, extra €21.90 and automatic drawer.');
    const explorerLine = { id: 'Explorer-16', title: 'Explorer Box 15+1 kg', tier: 'Premium', weightKg: 16, pricePerKg: 329.90 / 16, qty: 1, shopifyId: '52089141363026' };
    const retiredLines = [
      { id: 'Standard-5', title: 'Standard · 5 kg', tier: 'Standard', weightKg: 5, pricePerKg: 20, qty: 1, shopifyId: '52045370458450' },
      { id: 'upsell-extra-std-1kg', title: '+1 kg extra', tier: 'Standard', weightKg: 1, pricePerKg: 19.90, qty: 1, shopifyId: '52089042567506', isUpsell: true },
    ];
    const legacyNotice = "Il formato Standard è stato sostituito";
    async function restoreCart(items, expectedIds) {
      await evaluate(`localStorage.setItem('km-cart-v1', ${JSON.stringify(JSON.stringify(items))}); localStorage.removeItem('km-cart-retired-notice');`);
      await send('Page.navigate', { url: `${origin}/it/cart` });
      await until(() => evaluate(`!!document.querySelector('main aside [role="status"]') && document.querySelector('main aside [role="status"]').textContent.includes(${JSON.stringify(legacyNotice)})`), 'Legacy cart notice missing');
      const ids = await evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).map(line=>line.shopifyId)`);
      assert.deepEqual(ids, expectedIds);
    }
    await restoreCart(retiredLines, []);
    await send('Page.reload');
    await until(() => evaluate(`document.querySelector('main aside [role="status"]')?.textContent.includes(${JSON.stringify(legacyNotice)})`), 'Notice did not persist after refresh');
    const drawerControl = 'header button[aria-controls="storefront-cart"]';
    await until(() => evaluate(`!!document.querySelector(${JSON.stringify(drawerControl)})`), 'Cart button not available');
    await evaluate(`document.querySelector(${JSON.stringify(drawerControl)}).click()`);
    await until(() => evaluate(`document.querySelector('#storefront-cart').open && !!document.querySelector('#storefront-cart aside')`), 'Notice did not show in the drawer');
    await evaluate(`Array.from(document.querySelectorAll('#storefront-cart button')).find(button=>button.textContent === 'Chiudi avviso').click()`);
    await until(() => evaluate(`!document.querySelector('#storefront-cart aside') && !localStorage.getItem('km-cart-retired-notice')`), 'Unable to dismiss the notice');
    await evaluate(`document.querySelector('#storefront-cart [aria-label="Chiudi carrello"]').click()`);
    await restoreCart([...retiredLines, explorerLine], [explorerLine.shopifyId]);
    const extraButton = `Array.from(document.querySelectorAll('main button')).find(button=>button.textContent === 'Aggiungi 1 kg extra')`;
    await until(() => evaluate(`!!(${extraButton})`), 'Extra missing for Explorer-only cart');
    await evaluate(`(${extraButton}).click()`);
    await until(() => evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).some(item=>item.shopifyId === '52089042993490' && item.pricePerKg === 21.90)`), 'Explorer-only cart cannot add €21.90 extra');
    await evaluate(`Array.from(document.querySelectorAll('#storefront-cart li')).find(line=>line.textContent.includes('Explorer')).querySelector('button[class*="remove"]').click()`);
    await until(() => evaluate(`JSON.parse(localStorage.getItem('km-cart-v1')).length === 0`), 'Extra persisted after the last matching box was removed');
    await send('Page.navigate', { url: `${origin}/it/reward?sid=checkout-fixture` });
    await until(() => evaluate(`document.body.textContent.includes('#QA-ORDINE')`), 'Order confirmation does not render fixture data');
    assert.match(await (await fetch(`${origin}/it/success`)).text(), /Pagamento riuscito/i);
    assert.equal((await fetch(`${origin}/it/rewards`)).status, 404);
    for (const route of ['/api/spin', '/api/spin/init', '/api/rewards/webhook']) {
      assert.equal((await fetch(origin + route, { method: 'POST', body: '{}' })).status, 404, route);
    }
    assert.equal((await fetch(`${origin}/api/checkout/create`, { method: 'POST', body: '{}' })).status, 403);
    for (const lang of ['it','en','es','fr','de']) {
      const response = await fetch(`${origin}/${lang}/policy/returns`);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /id="recesso"/);
      assert.match(html, /id="garanzia"/);
      assert.match(html, /mailto:sales@kilomystery.com/);
      assert.doesNotMatch(html, /48\s*(?:h|ore|hours|horas|heures|Stunden)\b/);
      assert.match(await (await fetch(`${origin}/${lang}/policy/terms`)).text(), new RegExp(`href="/${lang}/policy/returns"`));
      const shipping = await (await fetch(`${origin}/${lang}/policy/shipping`)).text();
      assert.match(shipping, new RegExp(`href="/${lang}/policy/returns"`));
      assert.match(shipping, new RegExp(`href="/${lang}/policy/terms"`));
    }
    assert.deepEqual(errors, []);
    console.log('PASS legacy cart notice and persistence, Explorer-only extra, order confirmation, retired routes and five localized consumer policies.');
    const seoRoutes = ['/it/pacchi-smarriti-amazon', '/it', '/it/pacchi-smarriti', '/en', '/it/pacchi-smarriti-poste', '/it/blog/mystery-box-guida'];
    const amazon = seoRoutes[0];
    const captureHeadings = () => evaluate(`Array.from(document.querySelectorAll('main h1, main h2')).map(heading => heading.textContent.trim())`);
    const navigateSeo = async (path, query = '') => {
      await send('Page.navigate', { url: origin + path + query });
      await until(() => evaluate(`location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete' && !!document.querySelector('main h1')`), `SEO page did not render: ${path}`);
    };
    await viewport(390, 844, true);
    const requestsBeforeAmazon = variantCatalogRequests;
    await navigateSeo(amazon, '?qa-mobile=1');
    await pause(550);
    assert.equal(variantCatalogRequests, requestsBeforeAmazon, 'Below-the-fold catalog requested on initial mobile render');
    assert.ok(await evaluate(`Array.from(document.querySelectorAll('main header a')).every(link => link.getBoundingClientRect().height >= 44)`));
    await evaluate(`document.querySelector('#prodotti').scrollIntoView({block:'start'})`);
    await ready();
    assert.ok(variantCatalogRequests > requestsBeforeAmazon, 'Catalog did not load when approaching the showroom');
    const editorialFaq = `Array.from(document.querySelectorAll('main details summary')).filter(summary=>!summary.closest('#prodotti'))`;
    assert.equal(await evaluate(`(${editorialFaq}).length`), 5);
    assert.ok(await evaluate(`(${editorialFaq}).every(summary=>summary.getBoundingClientRect().height >= 44)`));
    await evaluate(`(${editorialFaq})[0].click()`);
    assert.ok(await evaluate(`(${editorialFaq})[0].parentElement.open`));
    await shot('mobile-amazon-faq-and-catalog.png');

    await viewport(1440, 1050, false);
    const desktopHeadings = new Map();
    for (const route of seoRoutes) {
      await navigateSeo(route);
      desktopHeadings.set(route, await captureHeadings());
    }
    for (const width of [320, 390, 768]) {
      await viewport(width, 844, width < 768);
      for (const route of seoRoutes) {
        await navigateSeo(route);
        assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `Horizontal overflow: ${route} at ${width}px`);
        assert.deepEqual(await captureHeadings(), desktopHeadings.get(route), `Editorial headings changed on ${route} at ${width}px`);
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS Amazon mobile first render without a catalog request, catalog on approach, 44 px controls, six strategic URLs with heading parity and no horizontal overflow at 320, 390 and 768 px.');
    if (metaFixture) {
      await viewport(390, 844, true);
      const pixelEvents = () => evaluate(`JSON.parse(sessionStorage.getItem('qa-meta-events') || '[]')`);
      const chooseAccepted = `Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim() === 'Accetta tutti')`;
      await navigateSeo('/it/products', '?meta-fixture=1');
      await ready();
      assert.doesNotMatch(await evaluate(`document.querySelector('main').innerText`), /\b(?:Standard|Premium)\b/i);
      await until(() => evaluate(`!!(${chooseAccepted}) && window.__kmConsentChoice === 'reject'`), 'Consent banner did not initialize');
      assert.ok(!(await pixelEvents()).some(event => event[0] === 'init' || event[0] === 'track'), 'Pixel ran before consent');
      await evaluate(`(${chooseAccepted}).click()`);
      await until(() => evaluate(`window.__kmConsentChoice === 'accept'`), 'Consent was not stored');
      await evaluate(`document.querySelector('#prodotti [role="group"]').scrollIntoView({block:'center'})`);
      await until(async () => (await pixelEvents()).some(event => event[1] === 'ViewContent'), 'Meta ViewContent missing');
      await click('Aggiungi al carrello↗');
      await until(async () => (await pixelEvents()).some(event => event[1] === 'AddToCart'), 'Meta AddToCart missing');
      await evaluate(`document.querySelector('#storefront-cart a[href="/it/cart"]').click()`);
      await until(() => evaluate(`location.pathname === '/it/cart' && Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('Vai al checkout'))`), 'Cart did not load after consent');
      checkoutRequest = undefined;
      await evaluate(`Array.from(document.querySelectorAll('button')).find(button=>button.textContent.includes('Vai al checkout')).click()`);
      await until(() => !!checkoutRequest, 'Checkout request missing after consent');
      const events = await pixelEvents();
      assert.ok(events.some(event => event[0] === 'init' && event[1] === '123456789000001'));
      assert.ok(events.some(event => event[1] === 'PageView'));
      for (const type of ['ViewContent', 'AddToCart', 'InitiateCheckout']) {
        const calls = events.filter(event => event[0] === 'track' && event[1] === type);
        assert.equal(calls.length, 1, `Unexpected number of Meta events for ${type}`);
        assert.equal(calls[0][2].currency, 'EUR');
        assert.deepEqual(calls[0][2].contents.map(item => item.content_id), [initial.id]);
        assert.equal(calls[0][2].value, initial.price);
      }
      console.log('PASS Meta Pixel consent, PageView, ViewContent, AddToCart and InitiateCheckout with blocked analytics network and an intercepted checkout.');
    }
    console.log(`Screenshots: ${temp}`);
  } finally { socket?.close(); chrome.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
