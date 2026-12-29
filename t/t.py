import h
import subprocess,time,json
from playwright.sync_api import sync_playwright
bad=[]; n=[0]
def ck(name,got,want):
    n[0]+=1
    ok = abs(got-want)<0.01 if isinstance(want,(int,float)) and not isinstance(want,bool) else got==want
    if not ok: bad.append((name,got,want))
    print('ok ' if ok else 'BAD',name,got if ok else f'{got} want {want}')
try:
  with sync_playwright() as p:
    pg=h.page(p)
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    def boot():
        pg.reload(); h.ready(pg)
    boot()
    J=pg.evaluate
    J("""()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.saveSettings({onboarded:true,company:{name:'Test Shop'}});
      const P=(id,name,c,cost,price)=>{const p={id,name,cost,price,opening:10,unit:'Pcs',tax:'t0'};IX.setPCats(p,c);IX.save('products',p)};
      P('pE','HP EliteBook 840',['Laptops'],78000,85000);P('pD','Dell Latitude 7490',['Laptops'],66000,72000);P('pM','Wireless Mouse',['Accessories'],1000,1500);P('pL','HP LaserJet 1020',['Printers'],38000,42000);P('pR','TP-Link Router',['Networking'],5000,6500);
      IX.save('customers',{id:'c1',name:'Usman',phone:'03001234567'});
      window.sell=(items,ago=0,opt={})=>IX.save('docs',{type:opt.type||'receipt',number:IX.nextNumber(opt.type||'receipt',false),date:IX.addDays(IX.today(),-ago),due:'',partyId:opt.party||'',items:items.map(([pid,qty,price])=>{const p=IX.get('products',pid);return {id:IX.uid('l'),pid,name:p.name,qty,unit:'Pcs',price:price??p.price,cost:p.cost,disc:0,discType:'pct',tax:'t0'}}),discount:opt.discount||0,discType:'pct',shipping:0,fees:[],payments:opt.unpaid?[]:[{id:IX.uid('p'),date:IX.today(),amount:opt.paid??items.reduce((a,[pid,q,pr])=>a+q*(pr??IX.get('products',pid).price),0),method:'Cash'}],status:'sent'});
      window.C=()=>{const c=IX.invCalc(IX.S.investors.find(x=>x.name=='Ali Raza'));return {p:c.pending,c:c.confirmed,d:c.due,paid:c.paidP}};
      window.stock=id=>IX.stockMap().get(id)}""")
    # ---- form by hand
    J("location.hash='investors'"); pg.wait_for_timeout(200); pg.click('.page-h [data-new]')
    pg.click('[data-ok]'); ck('name required keeps form open',pg.locator('.modal').count(),1)
    pg.fill('#ivN','Ali Raza'); pg.fill('#ivP','0300 0000001'); pg.type('#ivA','500000'); ck('amount shown',pg.input_value('#ivA'),'500,000'); ck('words',pg.inner_text('#ivW'),'5 Lakh Rupees')
    pg.click('[data-q="40"]'); pg.fill('#ivS',J("IX.addDays(IX.today(),-30)"))
    pg.click('[data-open=c]'); 
    for c in ('Laptops','Accessories'): pg.click(f'[data-o="{c}"]')
    pg.screenshot(path='/tmp/s1.png'); pg.click('.inv-pf button')
    pg.fill('[aria-label="Profit % For Laptops"]','30')
    pg.click('[data-open=p]'); pg.fill('[data-find]','laserjet'); pg.click('[data-o=pL]'); pg.click('.inv-pf button'); pg.fill('[aria-label="Profit % For HP LaserJet 1020"]','50')
    pg.screenshot(path='/tmp/s2.png'); pg.click('[data-ok]'); pg.wait_for_timeout(200)
    ck('on detail page',J("location.hash.startsWith('#investor-')"),True)
    ck('no sales yet',J("C()"),{'p':0,'c':0,'d':0,'paid':0})
    # ---- sales
    J("sell([['pE',1]]);sell([['pM',3]]);sell([['pL',1]]);window.dl=sell([['pD',1]],1).id;window.oldS=sell([['pE',1,86000]],14).id;sell([['pR',2]])")
    c=J("C()"); ck('pending',c['p'],2100+600+2000+1800); ck('confirmed 14 days old',c['c'],2400)
    ck('today earned',J("IX.invLedger().get(IX.S.investors[0].id).filter(r=>r.date==IX.today()).reduce((a,r)=>a+r.earn,0)"),4700)
    pg.wait_for_timeout(200); pg.screenshot(path='/tmp/s3.png',full_page=True)
    # ---- money back on yesterday's Dell through the screen
    s0=J("stock('pD')"); J("location.hash='returns'"); pg.wait_for_timeout(200); pg.fill('#rQ','dell'); pg.click('[data-pick]'); pg.wait_for_timeout(100)
    ck('days left text','2 Days Left' in pg.inner_text('.ret-line'),True); pg.screenshot(path='/tmp/s4.png',full_page=True)
    ck('preview','1,800.00 Less' in pg.inner_text('#rEff'),True); pg.click('#rGo'); pg.wait_for_timeout(500)
    c=J("C()"); ck('pending after return',c['p'],4700); ck('confirmed same',c['c'],2400); ck('stock back',J("stock('pD')"),s0+1)
    ck('minus dated today',J("IX.invLedger().get(IX.S.investors[0].id).filter(r=>r.kind=='return').map(r=>[r.date==IX.today(),r.earn])"),[[True,-1800]])
    ck('money given back',J("(()=>{const d=IX.S.docs.find(d=>d.type=='credit');return [IX.calc(d).total,IX.calc(d).paid]})()"),[72000,72000])
    ck('drawer open',pg.locator('.drawer').count()>=1,True); J("document.querySelector('.drawer [data-a=close]').click()"); pg.wait_for_timeout(300)
    J("IX.go('investor-'+IX.S.investors[0].id)"); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/s5.png',full_page=True)
    # ---- delete the credit note puts it back
    J("(()=>{const d=IX.S.docs.find(d=>d.type=='credit');window._cn=IX.clone(d);IX.undoReturn(d);IX.remove('docs',d.id)})()"); ck('delete return restores',J("C()")['p'],6500); J("IX.save('docs',_cn)")
    # ---- repair 1000 on LaserJet (50%)
    def go(q,kind,**k):
        J("location.hash='x'");J("location.hash='returns'"); pg.wait_for_timeout(150); pg.fill('#rQ',q); pg.click('[data-pick]'); pg.click(f'[data-kind={kind}]')
        if 'cost' in k: pg.fill('#rC',str(k['cost']))
        if 'qty' in k: pg.fill('#rN',str(k['qty']))
        if 'cond' in k: pg.click(f'[data-cond={k["cond"]}]')
        pg.wait_for_timeout(50); pg.click('#rGo'); pg.wait_for_timeout(500)
        J("document.querySelectorAll('.drawer [data-a=close]').forEach(x=>x.click())"); pg.wait_for_timeout(300)
    s0=J("stock('pL')"); go('laserjet','repair',cost=1000); ck('repair cuts share',J("C()")['p'],4700-500); ck('repair stock same',J("stock('pL')"),s0); ck('repair in expenses',J("IX.S.expenses.map(e=>e.amount)"),[1000])
    s0=J("stock('pM')"); go('mouse','replace'); ck('replace earning same',J("C()")['p'],4200); ck('replace damaged stock',J("stock('pM')"),s0-1); ck('damaged count',J("IX.damagedMap().get('pM')"),1)
    go('mouse','refund',qty=1,cond='bad'); ck('partial return 1 of 3',J("C()")['p'],4000); ck('damaged not in stock',J("stock('pM')"),s0-1); ck('damaged 2',J("IX.damagedMap().get('pM')"),2)
    # ---- pay confirmed, then late return => minus next time
    J("(()=>{const o=IX.clone(IX.S.investors[0]);o.payouts=[{id:'o1',date:IX.today(),type:'profit',amount:2400}];IX.save('investors',o)})()"); ck('can pay 0',J("C()")['d'],0)
    J("IX.go('returns-'+oldS)"); pg.wait_for_timeout(200); pg.click('#rGo'); pg.wait_for_timeout(400); J("document.querySelectorAll('.drawer [data-a=close]').forEach(x=>x.click())"); ck('late return cut from next',J("C()")['d'],-2400)
    # ---- new % only for later sales
    ck('before change',J("C()")['p'],4000); iid=J("IX.S.investors[0].id"); pg.wait_for_timeout(20)
    J("IX.editInvestor(IX.S.investors[0].id)"); pg.fill('[aria-label="Profit % For Laptops"]','10'); pg.click('[data-ok]'); pg.wait_for_timeout(200)
    ck('old sales keep %',J("C()")['p'],4000); J("sell([['pE',1]])"); ck('new sale uses 10%',J("C()")['p'],4700)
    # ---- check warranty days per product
    J("(()=>{const p=IX.clone(IX.get('products','pE'));p.checkDays=0;IX.save('products',p)})()"); c=J("C()"); ck('0 day product confirmed at once',[round(c['p']),round(c['c'])],[1900,2800])
    # ---- category rename
    J("(()=>{for(const p of IX.S.products.filter(p=>IX.pcats(p).includes('Laptops')))IX.setPCats(p,['Notebooks']);IX.saveMany('products',IX.S.products);IX.renameInvestorCat('Laptops','Notebooks')})()"); c2=J("C()"); ck('rename keeps earnings',[round(c2['p']),round(c2['c'])],[1900,2800]); J("sell([['pD',1]])"); ck('sale after rename',J("C()")['p'],1900+600)
    # ---- over 100%
    J("IX.editInvestor()"); pg.fill('#ivN','Sana'); pg.fill('#ivD','60'); pg.click('[data-open=p]'); pg.click('[data-o=pL]'); pg.click('[data-ok]'); ck('100+ blocked',J("IX.S.investors.length"),1); pg.fill('#ivD','50'); pg.click('[data-ok]'); pg.wait_for_timeout(200); ck('100 allowed',J("IX.S.investors.length"),2)
    J("sell([['pL',1]])"); ck('both get share',J("IX.S.investors.map(i=>IX.invLedger().get(i.id).filter(r=>r.kind=='sale'&&r.pid=='pL').at(-1).earn)"),[2000,2000])
    # ---- unpaid bill, discount, tax, exchange
    J("window.un=sell([['pR',2]],0,{type:'invoice',party:'c1',unpaid:true,discount:10}).id"); J("IX.go('returns-'+un)"); pg.wait_for_timeout(200); pg.fill('#rN','2'); pg.click('#rGo'); pg.wait_for_timeout(400)
    ck('unpaid bill settled, no cash',J("(()=>{const cn=IX.S.docs.at(-1);return [IX.calc(IX.get('docs',un)).due,IX.calc(cn).total,cn.payments.map(p=>p.method)]})()"),[0,11700,['Return Adjusted']]); J("document.querySelectorAll('.drawer [data-a=close]').forEach(x=>x.click())"); pg.wait_for_timeout(300)
    J("window.ex=sell([['pD',1]],0,{type:'invoice',party:'c1'}).id"); J("IX.go('returns-'+ex)"); pg.wait_for_timeout(200); pg.click('[data-kind=exchange]'); pg.click('#rGo'); pg.wait_for_timeout(600)
    ck('new bill opened',pg.locator('.modal .editor').count(),1); pg.screenshot(path='/tmp/s6.png')
    J("""()=>{const cn=IX.S.docs.at(-1);const d=sell([['pL',1]],0,{type:'invoice',party:'c1',unpaid:true});d.exchangeOf=cn.id;IX.applyExchange(d);IX.save('docs',d);IX.settleExchange(d);window.R=[IX.calc(d).due,IX.calc(cn).due]}"""); ck('exchange credit used',J("R"),[0,30000])
    J("document.querySelectorAll('.modal-bg').forEach(x=>x.remove())")
    # ---- old style investor still works
    J("IX.save('investors',{id:'leg',name:'Old One',phone:'',defPct:10,catRates:[{cat:'Laptops',pct:8}],investments:[{id:'a',date:IX.today(),basis:'category',cat:'Laptops',amount:100000,pct:8,mode:'fixed'}],payouts:[]})"); ck('old investor same profit',J("(()=>{const c=IX.invCalc(IX.get('investors','leg'));return [c.all,c.due]})()"),[100000,8000])
    J("IX.go('investor-leg')"); pg.wait_for_timeout(150); ck('old investments shown','Older Investments' in pg.inner_text('#view'),True)
    J("IX.go('investors')"); pg.wait_for_timeout(150); pg.screenshot(path='/tmp/s7.png'); pg.click('[data-tab=earn]'); pg.screenshot(path='/tmp/s8.png')
    # ---- all pages open; reload keeps data; speed; phone
    for r in ['dashboard','invoices','quotes','pos','recurring','payments','customers','products','categories','purchases','expenses','reports','settings','returns']: J(f"location.hash='{r}'"); pg.wait_for_timeout(120)
    before=J("C()"); pg.wait_for_timeout(900); boot(); ck('reload keeps',J("(()=>{const c=IX.invCalc(IX.S.investors.find(x=>x.name=='Ali Raza'));return [c.pending,c.confirmed]})()"),[before['p'],before['c']])
    ms=J("""()=>{const base=IX.S.docs.filter(d=>d.type!='credit');const add=[];for(let i=0;i<20000;i++){const d=IX.clone(base[i%base.length]);d.id='z'+i;d.number='Z'+i;delete d.claims;add.push(d)}IX.S.docs.push(...add);IX.bump();const t=performance.now();IX.invLedger();return Math.round(performance.now()-t)}"""); print('20,000 bills:',ms,'ms')
    
    pg.reload(); h.ready(pg); pg.set_viewport_size({'width':390,'height':844}); J("IX.go('investor-'+IX.S.investors[0].id)"); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/m1.png'); print('phone overflow',J("document.documentElement.scrollWidth"))
    J("IX.editInvestor(IX.S.investors[0].id)"); pg.wait_for_timeout(300); pg.screenshot(path='/tmp/m2.png')
    print('errors',[e for e in errs if 'favicon' not in e and '404' not in e][:8]); print(n[0],'checks',len(bad),'bad')
except Exception as e: import traceback; traceback.print_exc(); bad.append('CRASH')
finally: h.bad+=[str(x) for x in bad]; h.n[0]+=n[0]; h.end()
