import h
import subprocess,time
from playwright.sync_api import sync_playwright
ck=h.ck
try:
  with sync_playwright() as p:
    pg=h.page(p); errs=pg.errs; J=pg.evaluate
    pg.wait_for_timeout(300)
    J("""()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.saveSettings({onboarded:true,company:{name:'Your Company Name'}});IX.save('customers',{id:'c1',name:'Ayesha Traders',address:'Main Boulevard',city:'Karachi',phone:'03001234567'});
     const l=(n,q,pr)=>({id:IX.uid('l'),pid:'',name:n,qty:q,unit:'Pcs',price:pr,cost:0,disc:0,discType:'pct',tax:'t0'});
     IX.save('docs',{id:'d1',type:'invoice',number:'INV-2026-0038',date:'2026-12-16',due:'2026-12-30',termsDays:14,partyId:'c1',items:[l('USB-C Charger 65W',3,4200),l('Laptop Stand',1,2600)],discount:0,discType:'pct',shipping:0,fees:[],payments:[{id:'p1',date:'2026-12-16',amount:2000,method:'Cash'}],notes:'Thank you for your business!',terms:'Payment is due within 14 days.',template:'aurora',accent:'#00a862',status:'sent',custom:[]});}""")
    # edit bill: add two payments by hand
    for amt,d in ((3000,'2026-12-20'),(4500,None)):
        J("IX.editDoc('d1')"); pg.wait_for_timeout(300)
        if d: pg.fill('#ePayD',d)
        pg.fill('#ePayAmt',str(amt)); pg.wait_for_timeout(100); ck('switch turns on',pg.is_checked('#ePaid'),True)
        pg.locator('.modal-f [data-a=save]').click(); pg.wait_for_timeout(500); J("document.querySelectorAll('.drawer [data-a=close]').forEach(x=>x.click())"); pg.wait_for_timeout(300)
    ck('dates kept',J("IX.payList(IX.get('docs','d1')).map(p=>[p.date==IX.today()?'today':p.date,p.amount])"),[['2026-12-16',2000],['2026-12-20',3000],['today',4500]])
    ck('balance',J("IX.calc(IX.get('docs','d1')).due"),5700)
    J("IX.editDoc('d1')"); pg.wait_for_timeout(400); pg.locator('#ePaySec').scroll_into_view_if_needed(); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/p3.png'); J("document.querySelectorAll('.modal-bg').forEach(x=>x.remove())")
    J("IX.viewDoc('d1')"); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/p1.png')
    J("""()=>{const d=IX.get('docs','d1');const h=document.createElement('div');h.id='shot';h.style.cssText='position:fixed;inset:0;z-index:9999;background:#fff;overflow:auto;display:flex;flex-wrap:wrap';document.body.append(h);h.innerHTML=IX.thermalHTML(d)}"""); pg.locator('#shot .thermal').screenshot(path='/tmp/p2.png')
    for i,t in enumerate(['aurora','classic','bold','minimal','elegant','corporate']): J(f"document.querySelector('#shot').innerHTML=IX.paperHTML(IX.get('docs','d1'),{{template:'{t}'}})"); pg.locator('#shot .paper').screenshot(path=f'/tmp/q{i}.png')
    one=J("(()=>{const d=IX.clone(IX.get('docs','d1'));d.id='x';d.payments=[{id:'a',date:d.date,amount:15200,method:'Cash'}];return IX.paperHTML(d).includes('Payments Received')})()"); ck('full single payment stays simple',one,False)
    print('errors',errs)
except Exception as e: import traceback; traceback.print_exc(); h.bad.append('CRASH')
finally: h.end()
