import h,sys,os; from h import ck; from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    pg=h.page(p,fresh=sys.argv[1]=='old'); J=pg.evaluate
    if sys.argv[1]=='old':
        ck('old version',J("native.info().then(i=>i.version)"),'1.7.0')
        J("""()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.saveSettings({onboarded:true,company:{name:'Old Shop'}});IX.loadSample();IX.save('customers',{id:'keep',name:'Keep Me',phone:'0300 9999999'});IX.save('investors',{id:'inv',name:'Old Investor',phone:'',defPct:10,catRates:[],investments:[{id:'a',date:IX.today(),basis:'general',amount:100000,pct:8,mode:'fixed'}],payouts:[]})}"""); pg.wait_for_timeout(2500)
    v=J("JSON.stringify([IX.S.docs.length,IX.S.docs.reduce((a,d)=>a+IX.calc(d).total,0).toFixed(2),IX.S.products.length,IX.get('customers','keep').name,IX.S.investors.length,IX.S.settings.company.name])")
    if sys.argv[1]=='old': open('old.txt','w').write(v)
    else: ck('new version',J("native.info().then(i=>i.version)"),'1.8.1'); J("(()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());localStorage.removeItem('invoxa.news');return IX.maybeNews()})()"); pg.wait_for_timeout(1500); ck('update picture shows',pg.evaluate("(()=>{const i=document.querySelector('.modal.news img');return !!i&&i.naturalWidth>600})()")); h.shot(pg,'up-news.jpg'); ck('old data kept after update',v,open('old.txt').read()); ck('no errors',pg.errs,[])
    print(v); h.quit_app(pg)
h.end()
