# Hela adressbytet: den gamla appen i telefonen, den nya adressen kommer igång, den gamla skickar vidare.
import asyncio, ssl, http.server, threading, subprocess, os, json, re, urllib.request, socketserver, sys
from playwright.async_api import async_playwright
fel=[]; antal=0
def krav(ok,t,d=''):
    global antal; antal+=1
    print('OK  ' if ok else 'FEL ',t,'' if ok else d); (None if ok else fel.append(t))
subprocess.run('openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/fk.pem -out /tmp/fc.pem -days 2 -subj /CN=prov -addext "subjectAltName=DNS:form30.github.io,DNS:fysstark.se" 2>/dev/null',shell=True)
LAGE={'gammal':'/tmp/byggb25/dist'}; TYP={'.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg'}
def ge(h,mapp,vag):
    vag=vag.split('?')[0]; vag='index.html' if vag in('','/') else vag.lstrip('/'); p=os.path.join(mapp,vag)
    if not os.path.isfile(p): h.send_response(404); h.send_header('Access-Control-Allow-Origin','*'); h.end_headers(); return
    b=open(p,'rb').read(); h.send_response(200); h.send_header('Content-Type',TYP.get(os.path.splitext(p)[1],'application/octet-stream')); h.send_header('Content-Length',str(len(b))); h.send_header('Access-Control-Allow-Origin','*'); h.send_header('Cache-Control','max-age=0'); h.end_headers(); h.wfile.write(b)
class Tyst(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
class Gammal(Tyst):
    def do_GET(self):
        if not self.path.startswith('/form30/'): self.send_response(404); self.end_headers(); return
        if LAGE['gammal']=='flyttad': self.send_response(301); self.send_header('Location','https://fysstark.se/'+self.path[8:]); self.end_headers(); return
        ge(self,LAGE['gammal'],self.path[8:])
class Ny(Tyst):
    def do_GET(self): ge(self,'/tmp/ny_adress/dist',self.path)
class S(socketserver.ThreadingMixIn,http.server.HTTPServer): daemon_threads=True; allow_reuse_address=True
def starta(port,h):
    s=S(('127.0.0.1',port),h); c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/tmp/fc.pem','/tmp/fk.pem'); s.socket=c.wrap_socket(s.socket,server_side=True); threading.Thread(target=s.serve_forever,daemon=True).start(); return s
def sql(q): return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:4999/sql',data=q.encode())).read().decode())
U='https://form30.github.io/form30/'; N='https://fysstark.se/'; LS="JSON.parse(localStorage['form30:v1'])"
KROM='Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'; SAMSUNG=KROM.replace('Chrome/159','SamsungBrowser/31.0 Chrome/148')
async def main():
    pr=subprocess.Popen(['node','/home/claude/sqltest/server.mjs'],stdout=subprocess.DEVNULL); gs=starta(8443,Gammal); await asyncio.sleep(5)
    try:
      async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--ignore-certificate-errors','--host-resolver-rules=MAP form30.github.io:443 127.0.0.1:8443, MAP fysstark.se:443 127.0.0.1:8444'],env={**os.environ,'no_proxy':'127.0.0.1,localhost,form30.github.io,fysstark.se','NO_PROXY':'127.0.0.1,localhost,form30.github.io,fysstark.se'})
        async def telefon(w=360,h=697,ua=KROM,stanna=True):
            c=await b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,locale='sv-SE',timezone_id='Europe/Stockholm',user_agent=ua,device_scale_factor=2,ignore_https_errors=True); c.set_default_timeout(9000); g=await c.new_page(); g.on('pageerror',lambda e:(print('SIDFEL',e),fel.append(str(e))))
            if stanna: await c.add_init_script("try{localStorage['form30:webblasare']='1'}catch(e){}")
            return g
        async def stang(g):
            for _ in range(6):
                k=g.locator('[role=dialog]:not([aria-label="Fysstark har en ny adress"]) [data-back]')
                if not await k.count(): await g.wait_for_timeout(200)
                if not await k.count(): return
                await k.last.click(); await g.wait_for_timeout(150)
        async def konto(namn,ua=KROM):
            g=await telefon(ua=ua); await g.goto(U); await g.click('text="Kom igång"'); await g.fill('[name=username]',namn); await g.fill('[name=password]','hemligt-123'); await g.click('[form=form]'); await g.click('text="Jag har sparat koden"'); await g.click('text="Nästa"'); await g.click('text="Börja"'); await g.wait_for_timeout(600); await stang(g); await g.evaluate('navigator.serviceWorker.ready'); return g
        async def oppna(g):
            # Appen kan ladda om sig själv för en ny version i samma ögonblick.
            for _ in range(3):
                try: await g.reload(); break
                except Exception: await g.wait_for_timeout(1000)
            await g.wait_for_selector('nav'); await g.wait_for_timeout(1500)
        flyttad=lambda g: g.locator('[aria-label="Fysstark har en ny adress"]').count()
        ver=lambda g: g.evaluate('caches.keys()')
        print('--- I dag: versionen som ligger ute'); alle=await konto('Alle'); sus=await konto('Susanne',SAMSUNG); danne=await konto('Danne'); v0=await ver(sus)
        krav((await sus.evaluate('location.host'))=='form30.github.io','provet körs på den gamla adressen')
        for g in (alle,sus):
            await g.click('text="Prova appen"'); await g.click('[role=alertdialog] >> text="Prova"'); await g.wait_for_timeout(2000); await g.fill('#steps','8000'); await g.click('main form button:has-text("Spara")'); await g.wait_for_timeout(4000); await stang(g)
        print('rader:',sql('select name,points from public.form30_participants order by 1'))
        print('--- Versionen med sidan läggs ut, adressen är inte köpt'); LAGE['gammal']='/tmp/v1_ny'
        for g in (alle,sus):
            for _ in range(3): await oppna(g); await stang(g)
        krav((await ver(sus))!=v0,f'ny version hämtad {v0} {await ver(sus)}'); krav(await flyttad(sus)==0 and await flyttad(alle)==0,'inget visas så länge den nya adressen inte finns')
        print('--- Den nya adressen är igång och den gamla skickar vidare'); ns=starta(8444,Ny); LAGE['gammal']='flyttad'
        await oppna(sus); krav((await sus.evaluate('location.href'))==U,'den gamla appen öppnas fortfarande ur telefonens minne'); krav(await flyttad(sus)==1,'och visar vägen'); t=(await sus.locator('[aria-label="Fysstark har en ny adress"]').inner_text()).replace('\n',' | '); print('sidan:',t); krav('Logga in som Susanne med samma lösenord.' in t,'med rätt namn')
        lank=await sus.locator('a:has-text("Öppna fysstark.se")').get_attribute('href'); krav(lank.startswith('intent://fysstark.se/?installera#Intent;') and 'package=com.android.chrome' in lank,f'från Samsungs webbläsare går länken till Chrome {lank}')
        await sus.screenshot(path='/home/claude/granskning/s/flytt_sus.png')
        await sus.click('text="Fortsätt här så länge"'); await sus.wait_for_timeout(300); await stang(sus); krav(await flyttad(sus)==0 and '8 000' in (await sus.inner_text('main')).replace('\u00a0',' '),'det går att stanna kvar'); await sus.click('main button:text-is("Ändra")'); await sus.fill('#steps','10000'); await sus.click('main form button:has-text("Spara")'); await sus.wait_for_timeout(4500); await stang(sus); r=sql("select points from public.form30_participants where name='Susanne'"); krav(r==[{'points':50}],f'och det som loggas där sparas på kontot {r}')
        await sus.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await sus.wait_for_timeout(700); krav(await flyttad(sus)==0,'sidan kommer inte tillbaka förrän appen startas om'); await oppna(sus); krav(await flyttad(sus)==1,'men då kommer den')
        print('--- Appen är öppen när bytet sker'); 
        await alle.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await alle.wait_for_timeout(900); krav(await flyttad(alle)==1,'visas när man kommer tillbaka till appen'); href=await alle.locator('a:has-text("Öppna fysstark.se")').get_attribute('href'); krav(href==N+'?installera',f'i Chrome är det en vanlig länk {href}')
        async with alle.context.expect_page() as ny_sida: await alle.click('a:has-text("Öppna fysstark.se")')
        f=await ny_sida.value; await f.wait_for_timeout(1500); t=(await f.inner_text('body')).replace('\n',' | '); krav((await f.evaluate('location.host'))=='fysstark.se' and 'Installera appen' in t,f'och leder till installationen på den nya adressen {t[:160]}'); await f.screenshot(path='/home/claude/granskning/s/flytt_installera.png')
        print('--- Logga in på den nya adressen')
        for namn,poang,ansvarig in (('Alle',40,True),('Susanne',50,False)):
            g=await telefon(); await g.goto(N); await g.click('text="Jag har redan ett konto"'); await g.fill('[name=username]',namn); await g.fill('[name=password]','hemligt-123'); await g.click('[form=form]'); await g.wait_for_selector('nav >> text=Träna'); await g.wait_for_timeout(2000); await stang(g); d=await g.evaluate(LS); krav(sum(x.get('steps',0) for x in d['days'].values())==(8000 if namn=='Alle' else 10000) and d['name']==namn,f'{namn}: allt följer med')
            await g.click('nav >> text=Profil'); await g.click('button:has-text("Konto") >> nth=0'); await g.wait_for_timeout(1200); krav((await g.locator('text=Ny start för alla').count()>0)==ansvarig,f'{namn}: {"fortfarande ansvarig" if ansvarig else "inte ansvarig"}'); await stang(g); krav(await flyttad(g)==0,'ingen flyttsida på den nya adressen')
        krav(sql('select count(*) n from public.form30_participants')==[{'n':3}],'inga dubbletter i topplistan')
        print('--- Den som inte har öppnat appen sedan dess (Danne)'); await oppna(danne); krav(await danne.locator('nav').count()==1 and await flyttad(danne)==0,'den gamla versionen öppnas som förut'); await danne.click('nav >> text=Deltagare'); await danne.wait_for_timeout(1500); krav('Susanne' in await danne.inner_text('main'),'och når fortfarande topplistan')
        ren=await telefon(stanna=False); await ren.goto(U+'?fysstark'); await ren.wait_for_timeout(1200); krav((await ren.evaluate('location.href')).startswith(N) and 'Installera appen' in await ren.inner_text('body'),f"en gammal länk på en ny telefon leder rätt {await ren.evaluate('location.href')}")
        print('--- Storlekar')
        for w,h in ((320,568),(344,740),(360,640),(390,844),(430,932),(740,340),(800,1232),(1280,752)):
            for tema in ('ljust','morkt'):
                await sus.set_viewport_size({'width':w,'height':h}); await sus.evaluate("(t)=>{const s=JSON.parse(localStorage['form30:v1']); s.theme=t; localStorage['form30:v1']=JSON.stringify(s)}",tema); await oppna(sus); x=await sus.evaluate("()=>{const d=document.querySelector('[aria-label=\"Fysstark har en ny adress\"]'); const k=[...d.querySelectorAll('a,button')].map(e=>e.getBoundingClientRect()); const s=d.querySelector('.overflow-y-auto'); return {bredd:document.documentElement.scrollWidth-innerWidth,ut:k.filter(r=>r.left<0||r.right>innerWidth).length,rull:s.scrollHeight-s.clientHeight}}"); krav(x['bredd']<=0 and x['ut']==0,f'{w}×{h} {tema}: ryms, rullar {x["rull"]} px',str(x)); await sus.screenshot(path=f'/home/claude/granskning/s/flytt_{w}_{tema}.png')
        await b.close(); print('\nkontroller:',antal,'FEL:',fel or 'inga')
    finally: pr.terminate(); gs.shutdown()
asyncio.run(main())
