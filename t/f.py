import h,os,glob,time,traceback,json
from h import ck,WIN
from playwright.sync_api import sync_playwright
def close(pg): pg.evaluate("document.querySelectorAll('.drawer [data-a=close]').forEach(x=>x.click());document.querySelectorAll('.modal-bg').forEach(x=>x.querySelector('.modal').close())"); pg.wait_for_timeout(250)
try:
  with sync_playwright() as p:
    pg=h.page(p,shot='a-signin.jpg'); J=pg.evaluate; W=pg.wait_for_timeout
    go=lambda r:(J(f"IX.go('{r}')"),W(250)); docs=os.path.expanduser('~/Documents/INVOXA')
    if WIN: ck('version',J("native.info().then(i=>i.version)"),'1.8.2')
    # first run
    J("document.querySelectorAll('.modal-bg').forEach(x=>x.remove());IX.onboard()"); pg.fill('#obn','Test Shop'); pg.fill('#obp','0300 1112223'); pg.fill('#obcity','Dadu'); pg.uncheck('#obs'); pg.click('[data-go]'); W(300)
    ck('first setup saved',J("[IX.S.settings.company.name,IX.S.settings.company.city,IX.S.docs.length]"),['Test Shop','Dadu',0])
    # category, product, supplier, customer by hand
    go('products'); pg.click('.page-h #add'); pg.fill('.modal [data-k=name]','USB-C Charger'); pg.fill('.modal [data-k=price]','4200'); pg.fill('.modal [data-k=cost]','3000'); pg.fill('.modal [data-k=opening]','20'); pg.fill('.modal [data-k=barcode]','111222333'); pg.locator('.modal [data-ok]').last.click(); W(300); close(pg)
    J("IX.editProduct()"); pg.fill('.modal [data-k=name]','Laptop Stand'); pg.fill('.modal [data-k=price]','2600'); pg.fill('.modal [data-k=cost]','1400'); pg.fill('.modal [data-k=opening]','5'); pg.locator('.modal [data-ok]').last.click(); W(300); close(pg)
    ck('2 products',J("IX.S.products.map(p=>[p.name,p.price,p.cost])"),[['USB-C Charger',4200,3000],['Laptop Stand',2600,1400]])
    go('customers'); pg.click('.page-h #add'); pg.fill('.modal [data-k=name]','Ayesha Traders'); pg.fill('.modal [data-k=phone]','0300 1234567'); pg.fill('.modal [data-k=city]','Karachi'); pg.click('.modal [data-ok]'); W(300)
    go('suppliers'); pg.click('.page-h #add'); pg.fill('.modal [data-k=name]','Metro Supplier'); pg.click('.modal [data-ok]'); W(300); ck('customer and supplier',J("[IX.S.customers.length,IX.S.suppliers.length]"),[1,1])
    # typed invoice: customer and products chosen from the lists
    st=lambda:J("IX.S.products.map(p=>IX.stockMap().get(p.id))")
    go('invoices'); pg.click('.page-h .btn.primary'); W(400); pg.type('#eParty','ayesha'); pg.locator('.ac-list .ac-it').first.dispatch_event('mousedown'); W(150)
    def item(i,name,qty):
        if i: pg.click('#eAdd'); W(100)
        r=pg.locator(f'#eItems .item[data-i="{i}"]'); r.locator('[data-k=name]').click(); r.locator('[data-k=name]').type(name); W(150); pg.locator('.ac-list .ac-it').first.dispatch_event('mousedown'); W(150); pg.locator(f'#eItems .item[data-i="{i}"] [data-k=qty]').fill(str(qty)); W(80)
    item(0,'usb',3); item(1,'laptop',1); ck('live total','15,200' in pg.inner_text('#eSum'),True); pg.check('#ePaid'); pg.fill('#ePayAmt','5000'); h.shot(pg,'b-editor.jpg')
    pg.click('.modal-f [data-a=save]'); W(900); ck('saved box',pg.locator('.modal-h h3').last.inner_text(),'Invoice Saved'); h.shot(pg,'c-saved.jpg'); ck('invoice numbers',J("(()=>{const c=IX.calc(IX.S.docs[0]);return [c.total,c.paid,c.due,IX.party(IX.S.docs[0]).name]})()"),[15200,5000,10200,'Ayesha Traders']); ck('stock went down',st(),[17,4])
    pg.click('[data-w=view]'); W(400); I=J("IX.S.docs[0].id")
    pg.click('.drawer [data-a=pay]'); pg.fill('#pA','4500'); pg.click('#pOK'); W(300); ck('second payment',J(f"IX.calc(IX.get('docs','{I}')).due"),5700); ck('bill shows payment list','Payments Received' in J(f"IX.paperHTML(IX.get('docs','{I}'))"),True)
    for m in ('thermal','packing','a4'): pg.click(f'#vm [data-m={m}]'); W(150)
    ck('bill drawn',pg.locator('#vPS .paper').count(),1); h.shot(pg,'d-bill.jpg')
    if WIN:
        W(2500); inv=glob.glob(docs+'/PDF Copies/Invoices/*/*.pdf'); ck('automatic PDF copy',len(inv)>=1 and os.path.getsize(inv[0])>20000); pg.click('.drawer [data-a=pdf]'); W(2500)
        for kind,sel in (('receipt printer','thermal'),('A4 printer','print')):
            pr=os.environ['PR_T' if sel=='thermal' else 'PR_A']; J(f"IX.saveSettings({{printers:{{...IX.S.settings.printers,thermal:'TestThermal',a4:'TestA4',thermalMode:'escpos',silentA4:true}}}})")
            W(600); pg.click('.drawer [data-a=dprint]' if sel=='thermal' else '.drawer [data-a=print]'); W(9000); ck('prints on '+kind,os.path.exists(pr) and os.path.getsize(pr)>3000)
        b=open(os.environ['PR_T'],'rb').read() if os.path.exists(os.environ['PR_T']) else b''; ck('receipt data has picture and cut',(b'\x1dv0' in b,b'\x1dV' in b),(True,True))
    close(pg)
    # quotation -> invoice
    go('quotes'); pg.click('.page-h .btn.primary'); W(300); item(0,'usb',2); pg.click('.modal-f [data-a=save]'); W(500); ck('quote saved box',pg.locator('.modal-h h3').last.inner_text(),'Quotation Saved'); pg.click('[data-w=view]'); W(300); ck('quote keeps stock',st(),[17,4])
    pg.click('.drawer [data-a=convert]'); W(400); pg.click('.modal-f [data-a=save]'); W(500); close(pg); ck('converted to invoice',J("IX.S.docs.map(d=>d.type)"),['invoice','quote','invoice']); ck('stock after convert',st(),[15,4])
    # purchase bill adds stock
    go('purchases'); pg.click('.page-h .btn.primary'); W(300); item(0,'usb',10); pg.click('.modal-f [data-a=save]'); W(500); close(pg); ck('purchase adds stock',st(),[25,4])
    # POS with barcode
    go('pos'); pg.fill('#pq','111222333'); pg.press('#pq','Enter'); W(150); pg.locator('#pgrid [data-p]').nth(1).click(); W(150)
    if pg.is_checked('#pauto'): J("document.querySelector('#pauto').click()")
    pg.fill('#pt','10000'); W(100); ck('change shown','3,200' in pg.inner_text('#psum'),True); pg.click('#pgo'); W(700); ck('POS saved box',pg.locator('.modal-h h3').last.inner_text(),'Sales Receipt Saved' if 'Sales Receipt' in J("IX.DOC_TYPES.receipt.label") else J("IX.DOC_TYPES.receipt.label")+' Saved'); h.shot(pg,'e-pos.jpg'); pg.click('[data-w=new]'); W(200); ck('POS stock',st(),[24,3])
    # expense, stock count, credit note, edit, void, duplicate
    go('expenses'); pg.click('.page-h #add'); pg.fill('.modal [data-k=amount]','1500'); pg.fill('.modal [data-k=payee]','Rent'); pg.click('.modal [data-ok]'); W(300); ck('expense',J("IX.S.expenses.map(e=>e.amount)"),[1500])
    go('products'); pg.click('.page-h .more-b'); pg.click('#adj'); pg.fill('#sn','30'); pg.click('.modal [data-ok]'); W(300); ck('stock count',st()[0],30)
    J("IX.viewDoc(IX.S.docs[2].id)"); W(300); pg.click('.drawer [data-a=void]'); pg.click('.modal [data-yes]'); W(300); ck('void puts stock back',st()[0],32); pg.click('.drawer [data-a=unvoid]'); W(200); ck('restore',st()[0],30); pg.click('.drawer [data-a=dup]'); W(400); pg.click('.modal-f [data-a=draft]'); W(400); close(pg); ck('draft copy',J("IX.S.docs.at(-1).status"),'draft')
    # list search, filter, quick menu
    go('invoices'); pg.fill('#q','ayesha'); W(300); ck('search',pg.locator('#lst tbody tr').count()>=1); pg.fill('#q',''); W(250); pg.click('#fseg [data-k=draft]'); W(200); ck('draft filter',pg.locator('#lst tbody tr').count(),1); pg.click('#fseg [data-k=all]'); W(200); ck('WhatsApp button on every row',pg.locator('[data-wa]').count(),pg.locator('#lst tbody tr').count()); h.shot(pg,'f-list.jpg'); pg.locator('[data-quick]').first.click(); W(150); ck('menu has WhatsApp','Send On WhatsApp' in pg.inner_text('.modal')); close(pg)
    # recurring
    J("(()=>{const d=IX.clone(IX.S.docs[0]);d.id='';d.number='REC-1';d.recurring={active:true,freq:'monthly',next:IX.today(),end:''};IX.save('docs',d)})()"); ck('recurring makes a bill',J("IX.runRecurring()"),1)
    # every report
    go('reports'); ks=J("[...document.querySelectorAll('#rn [data-r]')].map(x=>x.dataset.r)"); pg.select_option('#rr','year')
    bl=[]
    for k in ks:
        pg.click(f'#rn [data-r={k}]'); W(180)
        if not pg.inner_text('#rb').strip(): bl.append(k)
    ck('17 reports open',(len(ks),bl),(17,[])); pg.click('#rn [data-r=sales]'); W(500); h.shot(pg,'g-report.jpg')
    # every settings tab, theme, search box, alerts
    go('settings'); ts=J("[...document.querySelectorAll('#sn [data-t]')].map(x=>x.dataset.t)"); bl=[]
    for t in ts:
        pg.click(f'#sn [data-t={t}]'); W(400)
        if len(pg.inner_text('#sb'))<30: bl.append(t)
    ck('all settings tabs open',(len(ts)>=12,bl),(True,[])); 
    for th in ('dark','light'): J(f"IXTheme.set('{th}')"); W(150)
    pg.keyboard.press('Control+k'); W(200); ck('search box',pg.locator('.modal-bg').count(),1); close(pg); J("document.querySelectorAll('.modal-bg').forEach(x=>x.remove())")
    for r in J("[...document.querySelectorAll('#nav .nav-a[href^=\"#\"]')].map(a=>a.dataset.r)"):
        if r in('whatsapp','account','support'): continue
        go(r); ck('page '+r,len(pg.inner_text('#view'))>20)
    go('dashboard'); W(800); h.shot(pg,'h-dashboard.jpg')
    # backup and restore
    snap=J("[IX.S.docs.length,IX.S.products.length,IX.S.customers.length,IX.S.expenses.length]")
    if WIN:
        h.press_save(); ok=J("Promise.race([IX.backup().then(()=>'done'),new Promise(r=>setTimeout(()=>r('timeout'),25000))])"); f=glob.glob(os.path.expanduser('~/Documents/INVOXA-Backup-*.json'))+glob.glob(docs+'/INVOXA-Backup-*.json'); ck('backup file',(ok,len(f)),('done',1)); bk=f[0] if f else None
    else:
        with pg.expect_download() as d: J("IX.backup()")
        bk='/tmp/bk.json'; d.value.save_as(bk)
    go('settings'); pg.click('#sn [data-t=data]'); pg.click('#wipe'); pg.click('.modal [data-yes]'); W(500); ck('erase',J("IX.S.docs.length"),0)
    if bk: pg.click('#sn [data-t=data]') if pg.locator('#rs').count()==0 else None; pg.set_input_files('#rs',bk); pg.click('.modal [data-yes]'); W(900); ck('restore from backup',J("[IX.S.docs.length,IX.S.products.length,IX.S.customers.length,IX.S.expenses.length]"),snap)
    ck('no page errors',(pg.errs,J("window._c")),([],[]))
    if WIN:
        W(1500); h.quit_app(pg); pg=h.page(p,fresh=False); J=pg.evaluate; ck('data after closing and opening',J("[IX.S.docs.length,IX.S.products.length,IX.S.customers.length,IX.S.expenses.length]"),snap)
        J("(()=>{IX.save('docs',{id:'x5',type:'invoice',number:'INV-PIN',date:IX.today(),items:[],payments:[]})})()")
except Exception: traceback.print_exc(); h.bad.append('CRASH')
finally: h.end()
