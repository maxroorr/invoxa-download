import os,sys,subprocess,time,shutil,urllib.request,glob
WIN=sys.platform=='win32'; EXE=os.environ.get('INVOXA_EXE',''); DATA=os.path.join(os.environ.get('APPDATA',''),'invoxa'); srv=None
bad=[]; n=[0]
def ck(name,got,want=True):
    n[0]+=1; ok=abs(got-want)<0.01 if isinstance(want,(int,float)) and not isinstance(want,bool) and isinstance(got,(int,float)) else got==want
    if not ok: bad.append(name)
    print('ok ' if ok else 'BAD',name,'' if ok else f'got {got!r} want {want!r}',flush=True)
def kill():
    if WIN: subprocess.run(['taskkill','/IM','INVOXA Invoice Studio.exe','/F'],capture_output=True); time.sleep(2)
def datadir():
    c=[d for d in glob.glob(os.path.join(os.environ['APPDATA'],'*')) if os.path.exists(os.path.join(d,'invoxa-data.json'))]
    return c[0] if c else None
def quit_app(pg):
    try: pg.evaluate("window.native.winClose()")
    except Exception: pass
    time.sleep(4); kill()
def ready(pg):
    for _ in range(80):
        try:
            if pg.evaluate("!!(window.IX&&IX.today&&IX.route&&!document.querySelector('#splash')&&document.querySelector('#nav .nav-a'))"): break
        except Exception: pass
        time.sleep(.5)
    time.sleep(1.5); pg.evaluate("()=>{const a=document.querySelector('#acct');if(a)a.remove();window._c=[];const o=console.error;console.error=(...a)=>{window._c.push(a.join(' '));o(...a)}}")
def page(p,fresh=True,shot=None):
    global srv
    if WIN:
        kill()
        if fresh:
            d=datadir()
            if d: shutil.rmtree(d,ignore_errors=True)
        subprocess.Popen([EXE,'--remote-debugging-port=9333']); 
        for _ in range(60):
            try: urllib.request.urlopen('http://127.0.0.1:9333/json/version',timeout=2); break
            except Exception: time.sleep(1)
        b=p.chromium.connect_over_cdp('http://127.0.0.1:9333'); pg=None
        for _ in range(40):
            for c in b.contexts:
                for x in c.pages:
                    if 'index.html' in x.url: pg=x
            if pg: break
            time.sleep(.5)
    else:
        if not srv: srv=subprocess.Popen(['python3','-m','http.server','8127','--directory','/tmp/ixapp'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
        pg=p.chromium.launch(executable_path='/usr/bin/google-chrome').new_context(viewport={'width':1440,'height':900},accept_downloads=True).new_page(); pg.goto('http://localhost:8127/index.html')
    pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e))); pg.set_default_timeout(15000)
    if shot: time.sleep(5); desk(shot)
    ready(pg); return pg
def desk(f):
    if not WIN: return
    subprocess.run(['powershell','-NoProfile','-Command',f"Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;[Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size);$i.Save('{os.path.abspath(f)}',[Drawing.Imaging.ImageFormat]::Jpeg)"],capture_output=True)
def shot(pg,f):
    try: pg.screenshot(path=f,type='jpeg',quality=60)
    except Exception as e: print('no picture',f,str(e)[:80])
def press_save():
    "press Enter in the Windows save box"
    if WIN: subprocess.Popen(['powershell','-NoProfile','-Command',"Start-Sleep 4;$w=New-Object -ComObject WScript.Shell;1..3|%{if($w.AppActivate('Save As')){$w.SendKeys('{ENTER}');break};Start-Sleep 1}"])
def end():
    if srv: srv.kill()
    kill(); print('RESULT',n[0],'checks',len(bad),'bad',bad,flush=True); sys.exit(1 if bad else 0)
