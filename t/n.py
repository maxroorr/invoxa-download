import h,time,traceback
from h import ck
from playwright.sync_api import sync_playwright
KEEP={'instl','rep','usedn','ed2','posv','pos1','clos','loads','br','staff','lock','ali','sal','feat'}
try:
  with sync_playwright() as p:
    pg=h.page(p); J=pg.evaluate; W=pg.wait_for_timeout
    J("()=>{window.__wa=[];addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href*=\"wa.me\"]');if(a){__wa.push(a.href);e.preventDefault()}},true)}")
    close=lambda:J("document.querySelectorAll('.modal-bg,.drawer,.drawer-bg').forEach(x=>x.remove())")
    go=lambda r:(close(),J("r=>{location.hash='x-none';}",r),W(60),J("r=>{location.hash=r}",r),W(200))
    toast=lambda:J("[...document.querySelectorAll('.toast,#toast *,#toasts *')].map(x=>x.textContent).pop()||''")
    shot=lambda f:h.shot(pg,f'n-{f}.jpg') if f in KEEP else None
    J("""()=>{close=document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.saveSettings({onboarded:true,company:{name:'Masroor Mobile',phone:'03001234567',city:'Dadu',address:'Main Bazar'}});
     const P=(id,name,c,cost,price,o={})=>{const p={id,name,cost,price,opening:10,unit:'Pcs',tax:'t0',...o};IX.setPCats(p,c);IX.save('products',p)};
     P('pA','Samsung A16',['Mobiles'],50000,60000,{serial:true,warranty:12,opening:0});P('pB','Oppo Screen',['Parts'],2000,3500);P('pC','Charger',['Accessories'],500,900);P('pD','Cover',['Accessories'],100,300);
     window.st=id=>IX.stockMap().get(id)||0; window.last=k=>IX.S[k].slice().sort((a,b)=>b.createdAt-a.createdAt)[0]; window.due=d=>IX.calc(d).due}""")
    # ---- buy with IMEIs through the editor
    J("IX.editDoc?0:0"); J("""()=>{const l=IX.line(IX.get('products','pA'),{price:50000,qty:3});l.imeis=['356789012345671','356789012345672','356789012345673'];IX.save('docs',{...IX.blankSale('bill',{partySnap:{name:'Supplier X'},items:[l]}),number:'B1'})}""")
    ck('stock after buying 3',J("st('pA')"),3); ck('free serials',J("IX.freeSerials('pA').length"),3)
    # ---- installment
    go('installments-new'); pg.fill('#iN','Usman Ali'); pg.fill('#iP','03001112223'); pg.click('#iI'); pg.keyboard.type('Samsung'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(150)
    ck('price filled',pg.input_value('#iC'),'60000'); pg.fill('#iT','72000'); pg.fill('#iA','12000'); pg.fill('#iX','6'); pg.fill('#iIM','356789012345671'); shot('inst')
    ck('plan rows',pg.locator('#pv tbody tr').count(),6); pg.click('#sv'); W(500)
    ck('installment bill due',J("due(last('docs'))"),60000); ck('stock 2',J("st('pA')"),2); ck('imei sold',J("IX.freeSerials('pA').length"),2); ck('customer made',J("IX.S.customers.some(c=>c.name==='Usman Ali')"))
    J("()=>{const d=IX.clone(last('docs'));d.plan.rows[0].date=IX.addDays(IX.today(),-3);window.iid=d.id;IX.save('docs',d)}"); go('installments'); shot('instl'); ck('late 10000','10,000' in pg.inner_text('#k')); 
    pg.click('[data-pay]'); W(200); shot('instpay'); ck('one pay window',pg.locator('.modal').count(),1); amt=J("[...document.querySelectorAll('.modal input')].map(i=>i.value).find(x=>x.replace(/,/g,'')==='10000')||''"); ck('pay amount filled',amt.replace(',',''),'10000'); pg.locator('.modal .btn.primary').last.click(); W(300)
    ck('after 1st installment',J("due(IX.get('docs',iid))"),50000); ck('next row 2',J("IX.planRows(IX.get('docs',iid)).findIndex(r=>r.left>0)"),1)
    # ---- imei search
    go('imei'); pg.fill('#q','356789012345671'); pg.click('#go'); W(150); t=pg.inner_text('#out'); ck('imei shows customer','Usman Ali' in t and 'In Warranty' in t and 'Supplier X' in t); shot('imei')
    # ---- repair
    go('repairs-new'); pg.fill('#jN','Bilal'); pg.fill('#jP','03112223334'); pg.fill('#jD','Oppo A57'); pg.fill('#jB','Screen Broken'); pg.click('[data-w=Charger]'); pg.fill('#jE','5000'); pg.fill('#jA','1000'); pg.click('#jPa'); pg.keyboard.type('Oppo'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(100); shot('repnew'); pg.click('#sv'); W(300)
    ck('part leaves stock',J("st('pB')"),9); ck('job saved',J("last('jobs').no+last('jobs').status+last('jobs').with"),'JOB-0001receivedCharger'); close(); go('repairs'); pg.click('[data-next]'); W(150); pg.click('[data-next]'); W(150); shot('rep'); pg.click('[data-tell]'); W(200); ck('repair wa text','ready' in J("decodeURIComponent(__wa.pop()||'')")); ck('told','Told' in pg.inner_text('#view')); pg.click('[data-next]'); W(150); ck('deliver balance',pg.input_value('#dP'),'4000'); pg.click('.modal [data-ok]'); W(400)
    ck('repair bill total',J("IX.calc(last('docs')).total"),5000); ck('repair bill paid',J("due(last('docs'))"),0); ck('repair profit',J("IX.calc(last('docs')).profit"),3000); ck('part once only',J("st('pB')"),9); ck('job delivered',J("last('jobs').status"),'delivered')
    # ---- used phone
    go('used-new'); pg.fill('#uN','Kashif'); pg.fill('#uP','03331112223'); pg.type('#uK','4120112345671'); ck('cnic format',pg.input_value('#uK'),'41201-1234567-1'); pg.fill('#uM','Redmi Note 12'); pg.fill('#uS','128GB'); pg.fill('#uI','861234567890123'); pg.fill('#uA','25000'); pg.fill('#uL','30000')
    pg.set_input_files('#uPh input[type=file] >> nth=0','t/photo.png'); W(500); ck('photo shown',pg.locator('#uPh img').count(),1); shot('usedn'); pg.click('#sv'); W(400)
    ck('used record',J("last('used').no+last('used').seller.cnic"),'USED-000141201-1234567-1'); ck('used stock',J("st(last('used').pid)"),1); ck('photo kept',J("(async()=>!!(await IX.Photos.get(last('used').photos.cnicF)))()")); go('used'); shot('used')
    # ---- exchange in the bill editor
    J("IX.newDoc('invoice')"); W(300); pg.fill('#eParty','Bilal'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(150)
    it=pg.locator('input[placeholder="Item Or Service Name"]').first; it.click(); pg.keyboard.type('Samsung'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(250)
    shot('ed1'); bx=pg.locator('.imei-box input').first; bx.fill('356789012345671'); bx.press('Enter'); W(100); ck('sold imei refused',pg.locator('.imei-chip').count(),0); bx=pg.locator('.imei-box input').first; bx.fill('356789012345672'); bx.press('Enter'); W(100); ck('imei chip',pg.locator('.imei-chip').count(),1)
    pg.locator('label:has(#tO)').click(); W(100); pg.fill('#tM','Vivo Y20'); pg.fill('#tS','64GB'); pg.fill('#tI','999888777666555'); pg.fill('#tV','15000'); pg.fill('#tL','18000'); W(200); shot('ed2'); pg.locator('.modal .btn.primary').last.click(); W(600); shot('ed3'); close()
    ck('exchange bill due 45000',J("due(IX.S.docs.find(d=>d.tradeIn))"),45000); ck('old phone in stock',J("IX.S.used.length+'/'+st(last('used').pid)"),'2/1'); ck('old phone cost',J("IX.get('products',last('used').pid).cost"),15000)
    J("window.xid=IX.S.docs.find(d=>d.tradeIn).id"); J("IX.viewDoc(xid)"); W(300); shot('view'); close()
    # ---- quick POS: imei product, bundle, variants
    go('variants-new'); pg.fill('#vN','Infinix Hot 40'); pg.locator('label:has(#vS)').click(); pg.fill('[data-add=colors]','Black, Blue'); pg.press('[data-add=colors]','Enter'); pg.fill('[data-add=sizes]','128GB,256GB'); pg.press('[data-add=sizes]','Enter'); ck('4 choices',pg.locator('#vT tbody tr').count(),4)
    for i,(q,c,pr) in enumerate([(3,30000,35000),(2,33000,39000),(1,30000,35000),(0,33000,39000)]):
        for j,x in enumerate((q,c,pr)): pg.locator('#vT tbody tr').nth(i).locator('input').nth(j).fill(str(x))
    shot('var'); pg.click('#sv'); W(300); ck('variant stock',J("[...IX.groups().values()][0].list.map(p=>st(p.id)).sort().join()"),'0,1,2,3')
    go('bundles'); shot('bun0'); pg.locator('#nw,[data-new]').first.click(); W(200); shot('bunf')
    pg.fill('#bN','A16 Combo'); 
    for x in ('Charger','Cover'):
        pg.click('#bA'); pg.fill('#bA',''); pg.keyboard.type(x); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(120)
    pg.fill('#bP','1000'); shot('bunf'); pg.locator('.modal [data-ok],#view #sv').first.click(); W(300); ck('bundle saved',J("IX.S.bundles.length+'/'+IX.bundleStock(IX.S.bundles[0])"),'1/10')
    go('pos'); shot('pos0'); pg.locator('[data-bun]').first.click(); W(150); J("()=>0"); pg.locator('.pcard',has_text='Infinix').first.click(); W(250); shot('posv')
    pg.locator('.modal button, .modal [data-pick]').filter(has_text='256GB').first.click(); W(200); pg.locator('.pcard',has_text='Samsung').first.click(); W(200); ck('pos imei asked',pg.locator('#pcart .imei-box').count()>0); b=pg.locator('#pcart .imei-box input').last; b.fill('356789012345673'); b.press('Enter'); W(150); shot('pos1'); ck('pos imei chip','356789012345673' in pg.inner_text('#pcart'))
    (J("(()=>{const a=document.querySelector('#pauto');if(a&&a.checked)a.click()})()"),pg.click('#pgo')); W(700); close(); ck('pos bill',J("IX.calc(last('docs')).total"),100000); ck('bundle stock taken',J("st('pC')+'/'+st('pD')"),'9/9'); ck('pos profit',J("IX.calc(last('docs')).profit"),400+6000+10000)
    # ---- load and wallets
    go('loads'); pg.click('#lB'); W(100); pg.fill('#aA','5000'); pg.click('.modal [data-ok]'); W(150); pg.fill('#lP','03450001112'); pg.fill('#lA','1000'); pg.fill('#lE','20'); pg.click('#lF .btn.primary'); W(150); ck('easyload left (fee in the load)',J("IX.walletBal('Easyload')"),4020)
    pg.select_option('#lT','JazzCash, Cash Given'); pg.fill('#lA','2000'); pg.fill('#lE','40'); pg.locator('label:has(#lX)').click(); pg.click('#lF .btn.primary'); W(150); ck('jazzcash up',J("IX.walletBal('JazzCash')"),2000); shot('loads')
    # cash: -5000 +1000 ; -2000 +40
    # ---- expense and day closing
    J("IX.save('expenses',{date:IX.today(),category:'Rent',amount:700,method:'Cash'})"); go('closing'); shot('clos0'); ck('cash day',J("JSON.stringify(IX.cashDay(IX.today()))"),'{"sales":127000,"old":0,"repair":0,"load":-5960,"supIn":0,"refund":0,"sup":25000,"exp":700}')
    pg.fill('#cM','5000'); pg.fill('[data-n="5000"]','20'); pg.fill('[data-n="100"]','3'); pg.fill('#cC','40'); W(100); ck('correct cash','Cash Is Correct' in pg.inner_text('#cD')); pg.fill('#cC','0'); W(80); ck('short 40','Short' in pg.inner_text('#cD') and '40' in pg.inner_text('#cD')); shot('clos'); pg.click('#cG'); W(300); ck('closing saved',J("last('closings').diff"),-40); ck('says closed','Closed' in pg.inner_text('.page-h'))
    # ---- cheque pays the bill
    go('cheques'); pg.click('#nw'); W(150); pg.fill('#qP','Bilal'); pg.press('#qP','Tab'); W(200); pg.fill('#qN','778899'); pg.fill('#qA','20000'); pg.fill('#qT',J("IX.addDays(IX.today(),1)")); print('  bills',pg.inner_text('#qO')); pg.select_option('#qO',J("xid")); pg.click('.modal [data-ok]'); W(200); shot('chq'); ck('reminder','Tomorrow' in pg.inner_text('#nt')); pg.click('[data-s=cleared]'); W(200); ck('bill now 25000',J("due(IX.get('docs',xid))"),25000); pg.click('[data-f=all]'); pg.click('[data-s=waiting]'); W(200); ck('undo cheque',J("due(IX.get('docs',xid))"),45000)
    # ---- void exchange bill gives everything back
    J("()=>{const d=IX.clone(IX.get('docs',xid));window.vd=d}"); 
    # ---- branches
    go('branches'); pg.click('[data-new]'); W(150); pg.fill('#b1','Saddar Branch'); pg.click('.modal [data-ok]'); W(250); ck('two branches',J("IX.S.branches.length"),2); ck('old stock in main',J("IX.stockOf('main').get('pC')+'/'+(IX.stockOf(IX.S.branches.find(b=>b.id!='main').id).get('pC')||0)"),'9/0')
    pg.click('#tP'); pg.keyboard.type('Charger'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(150); pg.fill('#tQ','4'); W(100); shot('br'); pg.click('#tG'); W(250); ck('moved 4',J("IX.stockOf('main').get('pC')+'/'+IX.stockOf(IX.S.branches.find(b=>b.id!='main').id).get('pC')"),'5/4'); ck('total same',J("IX.stockOf('').get('pC')"),9)
    J("IX.setBranch(IX.S.branches.find(b=>b.id!='main').id)"); W(150); ck('this branch stock',J("st('pC')"),4); J("IX.save('docs',{...IX.blankSale('receipt',{items:[IX.line(IX.get('products','pC'),{qty:1})],payments:[{id:'z',date:IX.today(),amount:900,method:'Cash'}]})})"); ck('sold in branch',J("st('pC')+'/'+IX.stockOf('main').get('pC')"),'3/5'); ck('branch cash alone',J("IX.cashDay(IX.today()).sales"),900)
    go('reports'); J("IX.setBranch('main')")
    # ---- rates
    go('rates'); shot('rates'); 
    pg.select_option('#rC','Accessories'); W(80); ck('2 rates listed',pg.inner_text('#go'),'Change 2 Prices'); pg.click('#go'); W(150); pg.locator('.modal .btn').last.click(); W(200); ck('charger 950',J("IX.get('products','pC').price"),950); pg.click('#hs'); W(100); pg.click('[data-u]'); W(200); ck('undone',J("IX.get('products','pC').price"),900)
    # ---- staff
    go('staff'); shot('staff0'); pg.locator('#nw').click(); W(150); pg.fill('#o1','1234'); pg.fill('#o2','1234'); pg.click('.modal [data-ok]'); W(300); pg.fill('#sN','Ali'); pg.fill('#sP','1234'); pg.fill('#sS','30000'); pg.fill('#sR','2'); pg.fill('#sO',J("IX.today().slice(0,7)+'-01'")); pg.click('.modal [data-ok]'); W(200); ck('same pin refused',J("IX.S.staff.length"),0); pg.fill('#sP','5678'); shot('staffn'); pg.click('.modal [data-ok]'); W(300); ck('staff saved',J("IX.S.staff.length"),1); shot('staff')
    # ---- salary
    go('salaries'); pg.click('[data-a=Absent]'); W(150); pg.click('[data-ad]'); W(100); pg.fill('#mA','5000'); pg.click('.modal [data-ok]'); W(200); ck('salary left',J("IX.salaryOf(IX.S.staff[0],IX.today().slice(0,7)).left"),24000); ck('in expenses',J("last('expenses').category+last('expenses').amount"),'Salaries5000'); shot('sal'); pg.click('[data-py]'); W(100); pg.click('.modal [data-ok]'); W(200); ck('all paid',J("IX.salaryOf(IX.S.staff[0],IX.today().slice(0,7)).left"),0)
    # ---- lock and sign in as Ali
    pin=lambda c:([pg.keyboard.press(k) for k in c],W(250),pg.keyboard.press('Enter') if pg.locator('#lock:not([hidden])').count() else None,W(500))
    pg.reload(); pg.wait_for_selector('#lock:not([hidden])'); W(700); shot('lock'); ck('nothing behind lock',J("document.querySelector('#view').textContent.trim()"),''); pin('9999'); ck('wrong pin stays',pg.locator('#lock:not([hidden])').count(),1); shot('lockw')
    pg.reload(); pg.wait_for_selector('#lock:not([hidden])'); W(700); pin('5678'); ck('signed in as Ali',J("(IX.me||{}).name"),'Ali'); shot('ali')
    nav=J("[...document.querySelectorAll('.nav-a')].map(a=>a.dataset.r)"); ck('ali menu',[x for x in nav if x in('dashboard','reports','settings','investors','staff','salaries','expenses','commission','catalogue')],[]); print('  ali nav',nav)
    for r in ('reports','settings','investors','staff'): go(r); ck('blocked '+r,J("IX.current()")!=r)
    go('products'); shot('aliprod'); t=pg.inner_text('#view'); ck('no cost shown','50,000' not in t)
    J("window.last=k=>IX.S[k].slice().sort((a,b)=>b.createdAt-a.createdAt)[0]; window.st=id=>IX.stockMap().get(id)||0; window.due=d=>IX.calc(d).due; window.xid=IX.S.docs.find(d=>d.tradeIn).id")
    J("IX.viewDoc(xid)"); W(300); ck('no profit in bill','Profit' not in pg.inner_text('.drawer')); shot('alibill'); close()
    go('pos'); pg.locator('.pcard',has_text='Charger').first.click(); W(100); (J("(()=>{const a=document.querySelector('#pauto');if(a&&a.checked)a.click()})()"),pg.click('#pgo')); W(500); shot('alipos'); close(); ck('salesman stamped',J("last('docs').salesperson+'|'+last('docs').by"),'Ali|Ali')
    J("IX.newDoc('receipt')"); W(300); it=pg.locator('input[placeholder="Item Or Service Name"]').first; it.click(); pg.keyboard.type('Charger'); W(250); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); W(200); pg.locator('[data-k=disc]').first.fill('20'); W(150); n0=J("IX.S.docs.length"); pg.locator('.modal .btn.primary').last.click(); W(400); shot('alidisc'); print('  asks:',pg.locator('.modal').last.inner_text()[:200].replace('\n',' | ')); ck('20% discount not saved',J("IX.S.docs.length"),n0); close()
    ck('commission 2% of 900',J("IX.commissionOf(IX.S.staff[0],IX.today().slice(0,7)).com"),18)
    pg.click('#lockBtn'); W(400); pin('1234'); ck('owner again',J("!IX.me&&IX.can('profit')"))
    go('commission'); shot('com')
    ck('other income 60',J("IX.otherIncome(IX.today(),IX.today())"),60)
    # ---- voids
    J("IX.viewDoc(xid)"); W(200); u0=J("IX.S.used.length"); pg.click('.drawer [data-a=void]'); W(200); pg.locator('.modal .btn').last.click(); W(400); ck('exchange void: used phone gone',J("IX.S.used.length"),u0-1); ck('new phone back',J("st('pA')"),1); ck('old phone product gone',J("IX.S.products.some(p=>/Vivo/.test(p.name))"),False); close()
    J("window.jb=IX.S.docs.find(d=>d.jobId).id;IX.viewDoc(jb)"); W(200); pg.click('.drawer [data-a=void]'); W(200); pg.locator('.modal .btn').last.click(); W(400); ck('job open again',J("last('jobs').status+last('jobs').docId"),'ready'); ck('part still used once',J("IX.stockOf('').get('pB')"),9); pg.click('.drawer [data-a=unvoid]'); W(400); ck('job delivered again',J("last('jobs').status"),'delivered'); ck('part once',J("IX.stockOf('').get('pB')"),9); close()
    # ---- reports all open
    go('reports'); ids=J("[...document.querySelectorAll('[data-rep],[data-k],[data-rk]')].map(x=>x.dataset.rep||x.dataset.rk||x.dataset.k)"); print('  reports',ids[:30]); shot('rep0')
    # ---- features off
    go('settings'); J("IX.openSettingsTab('features')"); W(150); shot('feat'); pg.locator('label.perm',has=pg.locator('[data-ft=repair],[data-ft=repairs]')).first.click(); W(200); ck('repair left menu',J("[...document.querySelectorAll('.nav-a')].every(a=>a.dataset.r!=='repairs')")); go('repairs'); ck('page closed',J("IX.current()")!='repairs')
    ck('no page errors',pg.errs,[])
except Exception: traceback.print_exc(); h.shot(pg,'n-stop.jpg'); h.bad.append('CRASH')
finally: h.end()
