import h,time,os; from h import ck; from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    pg=h.page(p); J=pg.evaluate; ck('starts on 1.6.0',J("native.info().then(i=>i.version)"),'1.6.1')
    J("()=>{document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.saveSettings({onboarded:true,company:{name:'Live Shop'}});IX.save('customers',{id:'keep',name:'Keep Me'})}"); pg.wait_for_timeout(1500)
    t=0
    while t<240 and not J("!!document.querySelector('#updBar')"): time.sleep(5); t+=5
    ck('update offered by itself','1.7.0' in (J("(document.querySelector('#updBar')||{}).innerText||''"))); print('after',t,'s')
    J("document.querySelector('#updBar button').click()"); time.sleep(75); h.kill()
    pg=h.page(p,fresh=False,shot='u-live.jpg'); J=pg.evaluate; ck('now 1.6.0',J("native.info().then(i=>i.version)"),'1.7.0'); ck('data kept',J("[IX.S.settings.company.name,IX.S.customers.length,typeof IX.sendWhatsApp,typeof IX.commissionOf]"),['Live Shop',1,'function','function'])
h.end()
