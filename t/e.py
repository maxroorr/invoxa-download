import h,os,glob,time,json,traceback
from h import ck,WIN
from playwright.sync_api import sync_playwright
try:
  with sync_playwright() as p:
    pg=h.page(p); J=pg.evaluate; W=pg.wait_for_timeout; close=lambda:J("document.querySelectorAll('.modal-bg,.drawer,.drawer-bg').forEach(x=>x.remove())"); go=lambda r:(close(),J("r=>{location.hash=r}",r),W(350))
    J("""()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.newsMute('r1.8.0');IX.saveSettings({onboarded:true,bizAsked:1,company:{name:'Spice Corner',phone:'03001234567',city:'Dadu'}});IX.applyBiz(['restaurant']);
      const P=(id,name,cost,price,o={})=>{const q={id,name,cost,price,opening:40,unit:'Pcs',tax:'t0',...o};IX.setPCats(q,['Fast Food']);IX.save('products',q)};P('bun','Bun',20,0);P('bg','Burger',0,450,{recipe:[{pid:'bun',qty:1}]});P('cl','Cola',60,100,{barcode:'8961000012344'})}""")
    # every page of every trade
    J("IX.applyBiz(IX.BIZ.map(b=>b[0]))"); R=J("[...document.querySelectorAll('.nav-a')].map(a=>a.dataset.r)"); empty=[]
    for r in R:
        go(r)
        if J("document.querySelector('#view').innerText.trim().length")<10 or J("document.documentElement.scrollWidth>innerWidth+1"): empty.append(r)
    ck(f'{len(R)} pages open',empty,[])
    # tables, kitchen, payment in two ways
    go('tables'); pg.locator('[data-ad]').first.click(); W(150); pg.fill('#fm_n','4'); pg.click('.modal-bg [data-ok]'); W(300); pg.locator('.tb').first.click(); W(250); pg.click('[data-p=bg]'); W(80); pg.click('[data-p=bg]'); W(100); J("IX.saveSettings({thermal:{...IX.S.settings.thermal,autoPrint:false}})")
    pg.click('[data-ks]'); W(2500); close(); go('kitchen'); ck('kitchen has the order','2 ×' in pg.inner_text('#view')); h.shot(pg,'e-kitchen.jpg'); go('tables'); pg.locator('.tb.busy').first.click(); W(250); pg.click('[data-bl]'); W(250); pg.locator('.modal-bg [data-ok]').last.click(); W(250); pg.fill('[data-a="0"]','500'); pg.click('#tmA'); W(150); pg.locator('.modal-bg [data-ok]').last.click(); W(1500); close(); d=J("(()=>{const d=IX.S.docs.at(-1);return [IX.calc(d).total,d.payments.length,IX.stockMap().get('bun')]})()"); ck('table bill in two payments',d,[900,2,38])
    # customer screen
    go('pos'); 
    if WIN:
        n0=len([x for c in pg.context.browser.contexts for x in c.pages]); J("document.querySelector('#pScr').closest('.more-m')&&document.querySelector('.page-h .more-b').click()"); W(150); pg.click('#pScr'); W(3000); L=[x for c in pg.context.browser.contexts for x in c.pages if 'display.html' in x.url]; ck('customer screen opens',len(L),1); pg.fill('#pq','8961000012344'); pg.press('#pq','Enter'); W(700); t=L[0].inner_text('body') if L else ''; ck('it shows the cart',('Cola' in t,'100' in t),(True,True)); h.desk('e-screen.jpg'); J("()=>window.native.screenOpen(false)"); W(800)
    # camera button exists where a camera exists
    print('   camera',J("navigator.mediaDevices.enumerateDevices().then(l=>l.filter(d=>d.kind==='videoinput').length)"))
    # second business: own file, own data, and it stays after a restart
    close(); W(1500); a=J("IX.S.docs.length"); J("IX.addBook()"); W(200); pg.fill('#bkN','Shahani Tailors'); pg.click('.modal-bg [data-biz=tailor]'); pg.click('.modal-bg [data-ok]'); W(3500); h.ready(pg); ck('second business is empty',J("[IX.S.settings.company.name,IX.S.docs.length,IX.feat('tailor'),IX.feat('tables')].join('|')"),'Shahani Tailors|0|true|false'); J("IX.save('customers',{id:'cX',name:'Only Tailor'})"); W(2500); h.shot(pg,'e-book2.jpg')
    if WIN:
        f=sorted(os.path.basename(x) for x in glob.glob(os.path.join(h.datadir(),'invoxa-data*.json'))); ck('one file for each business',len(f),2); h.quit_app(pg); pg=h.page(p,fresh=False); J=pg.evaluate; W=pg.wait_for_timeout; ck('opens the same business again',J("IX.S.settings.company.name"),'Shahani Tailors'); ck('its data is there',J("IX.S.customers.some(c=>c.id==='cX')")); print('   backups',[os.path.basename(x) for x in glob.glob(os.path.expanduser('~/Documents/INVOXA/**/*.json'),recursive=True)][:6],[os.path.basename(x) for x in glob.glob(os.path.join(h.datadir(),'**/*.json'),recursive=True)][:10])
    pg.click('#bookBtn'); W(250); h.shot(pg,'e-books.jpg'); pg.click('.modal-bg [data-b=main]'); W(3500); h.ready(pg); ck('first business untouched',J("[IX.S.docs.length,IX.S.customers.some(c=>c.id==='cX'),IX.S.settings.company.name].join('|')"),f'{a}|false|Spice Corner')
    # numbers go away once read, also after a restart
    J("()=>{for(const i of [1,2])IX.save('products',{id:'l'+i,name:'Low '+i,cost:1,price:2,opening:0,lowStock:5,unit:'Pcs',tax:'t0',cats:['General'],category:'General'})}"); W(500); bell=J("[...document.querySelectorAll('button')].find(b=>/notif|alert/i.test((b.id||'')+(b.getAttribute('aria-label')||''))).id"); num=lambda:pg.evaluate("i=>document.getElementById(i).innerText.trim()",bell); ck('bell has a number',num()!=''); pg.click('#'+bell); W(400); pg.evaluate("document.querySelectorAll('.modal-bg').forEach(x=>x.querySelector('.modal').close?.())"); W(500); ck('gone after reading',num(),'')
    if WIN: W(1500); h.quit_app(pg); pg=h.page(p,fresh=False); W=pg.wait_for_timeout; W(800); ck('still gone after a restart',num(),'')
    ck('no errors',pg.errs,[])
except Exception as e: traceback.print_exc(); h.bad.append('STOP '+str(e)[:200])
h.end()
