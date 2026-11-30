const assert=require('node:assert/strict');
const fs=require('node:fs');
const server=require('./serve.cjs');
let chromium;
try{({chromium}=require('playwright'));}catch{({chromium}=require('C:/Users/TheMa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));}
(async()=>{
  await new Promise(resolve=>server.listen(4182,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  try{
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1050},permissions:['geolocation'],geolocation:{latitude:24.12,longitude:-110.32,accuracy:20}});
    const errors=[],requests=[],mutations=[];let outage=false,profile={id:7,nombre:'María López',email:'test@example.test',telefono:'6121234567',colonia:'Centro'};
    const stamp=new Date().toISOString(),expire=new Date(Date.now()+86400000).toISOString();
    await context.route('https://tile.openstreetmap.org/**', route => route.fulfill({
      contentType:'image/png',
      body:fs.readFileSync('icons/manifest-icon-192.png'),
    }));
    await context.route('https://aquapaz-api-production.up.railway.app/**',async route=>{
      const req=route.request(),path=new URL(req.url()).pathname;requests.push(path);
      if(['POST','PUT'].includes(req.method()))mutations.push({path,body:req.postDataJSON()});
      if(outage)return route.abort();
      if(path.includes('/gestion/'))return route.fulfill({status:403,json:{error:'No staff'}});
      let data=[];
      if(path==='/api/reportes/mapa')data={colonias:[{colonia:'Centro',no_agua:3,baja_presion:1,tengo_agua:2,ultima_actualizacion:stamp,expira:expire}]};
      if(path==='/api/pipas/operador')data={perfil:null,pedido:null};
      if(path==='/api/notificaciones')data=[{id:1,titulo:'Tu pedido de agua',mensaje:'La pipa está en camino.',tipo:'pipa',fecha:stamp}];
      if(path==='/api/pipas/pedidos')data=['en_camino','en_sitio','completada','cancelada','solicitada','asignada']
        .map((estado,index)=>({id:41+index,estado,litros:5000,colonia:'Centro',fecha:stamp}));
      if(path==='/api/pipas/cotizar')data={id:9,precio_centavos:48000,prueba:true,fuente:'aproximada'};
      if(path==='/api/pipas/operador/posicion')data={aceptada:true};
      if(path==='/api/pipas/ofertas')data=[{id:42,oferta_id:77,litros:5000,colonia:'Centro',precio_centavos:48000}];
      if(path==='/api/auth/perfil'){if(req.method()==='PUT')profile={...profile,...req.postDataJSON()};data={user:profile};}
      if(path==='/api/aquahome/dispositivos')data=req.method()==='POST'?{device:{id:'device-new'},device_key:'test-secret-only-once'}:{devices:[{id:'test-device',nombre:'Recipiente de casa',received_at:stamp,status:'online',percent:66.67,liters:2,demo_max_liters:3,stale_after_ms:30000}],server_time:new Date().toISOString()};
      return route.fulfill({json:data});
    });
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:4182/?sync=off');await page.locator('#login').waitFor();
    await page.evaluate(async user=>{const api=await import('/src/services/apiService.js');await api.writeSetting('session',{token:'web-test',user});window.dispatchEvent(new Event('auth-change'));location.hash='/';},profile);
    await page.locator('.water-status').waitFor();
    assert.match(await page.locator('[data-greeting]').innerText(),/María/);
    assert.equal(await page.locator('.water-status').getAttribute('data-water-state'),'no_agua');
    assert.match(await page.locator('.home-primary').innerText(),/Tu pipa está en camino/);
    assert.equal(requests.some(path=>path.includes('/gestion/')),false);
    assert.deepEqual(await page.locator('.sidebar-nav a').allTextContents().then(items=>items.map(x=>x.trim())),['Inicio','Mapa','Reportar','Pipas','Datos']);
    fs.mkdirSync('test-results/citizen-web',{recursive:true});
    await page.screenshot({path:'test-results/citizen-web/home-desktop.png',fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Home mobile overflow');
    await page.screenshot({path:'test-results/citizen-web/home-mobile.png',fullPage:true});
    await page.locator('.sidebar-nav a[href="#/mapa"]').click();await page.locator('.colony-map path').first().waitFor();
    assert.equal(await page.locator('.colony-map path[d*="NaN"]').count(),0);
    await page.locator('[data-colony]').selectOption('Centro');
    assert.match(await page.locator('[data-detail]').innerText(),/Sin agua/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Map mobile overflow');
    await page.screenshot({path:'test-results/citizen-web/map-mobile.png',fullPage:true});
    await page.locator('.sidebar-nav a[href="#/estadisticas"]').click();await page.locator('.data-colony-row').first().waitFor();
    await page.locator('[data-search]').fill('Centro');assert.ok(await page.locator('.data-colony-row').count()>0);assert.ok((await page.locator('.data-colony-row').allTextContents()).every(text=>text.includes('Centro')));
    await page.goto('http://127.0.0.1:4182/#/perfil');await page.locator('[data-profile] button:not([disabled])').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Profile mobile overflow');
    await page.screenshot({path:'test-results/citizen-web/profile-mobile.png',fullPage:true});
    await page.locator('[name=nombre]').fill('María Prueba');await page.locator('[data-profile] button').click();
    await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('correctamente'));
    assert.equal(await page.evaluate(async()=>{const api=await import('/src/services/apiService.js');return(await api.context()).session.user.nombre;}),'María Prueba');
    await page.goto('http://127.0.0.1:4182/#/aquahome');await page.locator('.tank-gauge').waitFor();assert.match(await page.locator('.tank-gauge').innerText(),/67%/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'AquaHome mobile overflow');
    await page.screenshot({path:'test-results/citizen-web/aquahome-mobile.png',fullPage:true});
    await page.locator('[data-create] input').fill('Nuevo recipiente');await page.locator('[data-create] button').click();await page.locator('[data-secret][open]').waitFor();
    assert.match(await page.locator('[data-key]').innerText(),/test-secret/);await page.locator('[data-close]').click();assert.equal(await page.locator('[data-key]').innerText(),'');
    await page.goto('http://127.0.0.1:4182/#/pipas');
    const marker=page.locator('.delivery-marker');
    await marker.waitFor();
    await page.locator('[data-action=location][data-id="41"]').waitFor();
    assert.deepEqual(await page.locator('[data-action=location]').evaluateAll(buttons=>buttons.map(button=>button.dataset.id)),['41','42']);
    assert.equal(await page.locator('#order input:not([type=hidden])').count(),0);
    await page.locator('#order [type=submit]').click();
    await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('Elige el punto'));
    await page.locator('[data-locate-delivery]').click();
    await page.waitForFunction(()=>document.querySelector('#order [name=latitud]').value==='24.12');
    await marker.scrollIntoViewIfNeeded();
    const pin=await marker.boundingBox();
    await page.mouse.move(pin.x+pin.width/2,pin.y+pin.height/2);
    await page.mouse.down();
    await page.mouse.move(pin.x+pin.width/2+48,pin.y+pin.height/2+32,{steps:5});
    await page.mouse.up();
    const latitude=Number(await page.locator('#order [name=latitud]').inputValue());
    const longitude=Number(await page.locator('#order [name=longitud]').inputValue());
    assert.ok(latitude<24.12 && longitude>-110.32);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Pipas mobile overflow');
    await page.screenshot({path:'test-results/citizen-web/pipas-mobile.png',fullPage:true});
    page.once('dialog',dialog=>dialog.accept());await page.locator('#order [type=submit]').click();
    await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('se guardaron'));
    const sentOrder=mutations.find(row=>row.path==='/api/pipas/pedidos');assert.equal(sentOrder.body.cotizacion_id,9);assert.equal(sentOrder.body.aceptar_cotizacion,true);assert.equal(sentOrder.body.precio_centavos,48000);
    assert.equal(sentOrder.body.latitud,latitude);
    assert.equal(sentOrder.body.longitud,longitude);
    assert.equal(sentOrder.body.colonia,'Centro');
    assert.equal(await page.locator('#order [name=latitud]').inputValue(),'');
    await page.goto('http://127.0.0.1:4182/#/disponibles');await page.locator('[data-accept="42"]').waitFor();
    await page.locator('[data-position]').click();await page.waitForFunction(()=>document.querySelector('[data-position-status]').textContent.startsWith('Ubicación compartida'));
    const position=mutations.find(row=>row.path==='/api/pipas/operador/posicion');assert.equal(position.body.precision,20);assert.ok(Number.isSafeInteger(position.body.observada_en));
    await page.locator('[data-accept="42"]').click();await page.waitForURL('**/#/operador');
    const accepted=mutations.find(row=>row.path==='/api/pipas/pedidos/42/aceptar');assert.equal(accepted.body.oferta_id,77);
    await page.goto('http://127.0.0.1:4182/#/');await page.locator('.water-status').waitFor();outage=true;
    await page.locator('[data-refresh]').click();await page.waitForFunction(()=>document.querySelector('[data-source]').textContent.includes('guardada'));
    assert.match(await page.locator('[data-source]').innerText(),/guardada/);
    const invalid=await page.evaluate(async()=>{const{summarize}=await import('/src/services/communityService.js');return summarize({no_agua:8,expira:new Date(Date.now()-1000).toISOString()});});
    assert.equal(invalid.state,'sin_datos');assert.deepEqual(errors,[]);
    console.log('PASS inicio ciudadano, mapa real, búsqueda, perfil, AquaHome, credencial efímera, pipas, caché, caducidad y diseño móvil sin desbordamiento');
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
