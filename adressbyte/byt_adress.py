#!/usr/bin/env python3
"""Byter appens adress till fysstark.se i projektmappen som anges. Körs en gång, när adressen är köpt och pekar på GitHub."""
import sys, os, re
R=sys.argv[1]; GAMMAL='https://form30.github.io/form30/'; NY='https://fysstark.se/'
def las(p): return open(os.path.join(R,p),encoding='utf-8').read()
def skriv(p,t): open(os.path.join(R,p),'w',encoding='utf-8').write(t)
def edit(p,*par):
    t=las(p)
    for a,b in par:
        assert t.count(a)==1,(p,t.count(a),a[:120]); t=t.replace(a,b)
    skriv(p,t)
for f in ('public/manifest.webmanifest','public/manifest-platta.webmanifest'): edit(f,(GAMMAL,NY))
edit('index.html',(GAMMAL+'media/dela.png?2',NY+'media/dela.png'),
 ("""    <meta property="og:type" content="website" />
""","""    <!-- Dold för sökmotorer tills det finns en inbjudningskod. Alla som hittar sidan kan annars skapa konto och hamna i topplistan. -->
    <meta name="robots" content="noindex" />
    <script>
      // Installation och notiser kräver en säker anslutning.
      if (location.protocol === 'http:' && location.hostname === 'fysstark.se') location.replace('https:' + location.href.slice(5));
    </script>
    <meta property="og:type" content="website" />
"""))
skriv('public/CNAME','fysstark.se\n')
edit('vite.config.ts',(""".filter((f) => f !== 'sw.js' && !f.startsWith('media/'));""",""".filter((f) => f !== 'sw.js' && f !== 'CNAME' && !f.startsWith('media/'));"""))
edit('src/utils/invite.ts',("""/** Tillägget gör att Messenger hämtar den nya förhandsvisningen i stället för en sparad. Appen är densamma. */
const link = () => `${ADDRESS}?fysstark`;
""",""),("url: link() }","url: ADDRESS }"),("${TEXT}\\n${link()}","${TEXT}\\n${ADDRESS}"))
# Alla installerar från den nya adressen och får rätt namn direkt.
edit('src/utils/platform.ts',("""/** Appen bytte namn den 29 december 2026. På iPhone står det gamla namnet kvar under ikonen tills appen läggs till på nytt. */
export const OLD_NAME = 'Den kan ha kvar sitt gamla namn, FORM 30.';
export const HAVE_APP = `Har du redan appen? Öppna den från hemskärmen. ${OLD_NAME}`;
""","""export const HAVE_APP = 'Har du redan appen? Öppna den från hemskärmen.';
"""))
edit('src/components/Install.tsx',('isPhone, OLD_NAME, safariVersion','isPhone, safariVersion'),('help: `${FIND} ${OLD_NAME}`','help: FIND'),('help: `${nextTime} ${OLD_NAME}`','help: nextTime'),('export function Steps(','function Steps('))
# Sidan i den gamla appen behövs inte på den nya adressen.
os.remove(os.path.join(R,'src/components/Moved.tsx')); os.remove(os.path.join(R,'src/config/address.ts'))
t=las('src/App.tsx')
t=t.replace("import { Moved } from './components/Moved';\nimport { hasMoved } from './config/address';\n",'').replace("  const [moved, setMoved] = useMoved();\n",'').replace("installing || moved || saving","installing || saving")
t=re.sub(r"/\*\* Den nya adressen fungerar och appen är öppnad från den gamla\..*?\n}\n\nexport function App",'export function App',t,flags=re.S); t=re.sub(r"      \{moved && .*\n",'',t); assert 'oved' not in t.replace('removeEventListener','').replace('removed','') or 'Moved' not in t,'App.tsx'; skriv('src/App.tsx',t)
t=las('tests/regler.test.ts'); t=re.sub(r"  it\('visar vägen till den nya adressen först när den fungerar.*?\n  \}\);\n",'',t,flags=re.S)
t=t.replace("'components/Moved.tsx', ",'').replace('https://form30.github.io/form30/media/dela.png?2',NY+'media/dela.png').replace(GAMMAL,NY).replace('form30.github.io/form30/','fysstark.se/').replace('https%3A%2F%2Fform30.github.io%2Fform30%2F','https%3A%2F%2Ffysstark.se%2F')
t=t.replace("['config/database.ts', 'sync/feedback.ts', 'utils/platform.ts']","['config/database.ts', 'sync/feedback.ts']").replace('Bara upplysningen om det gamla namnet och gruppens kod får stå kvar.','Bara gruppens kod och repots namn får stå kvar.').replace("heter Fysstark utåt men behåller adressen och lagringen från tiden som FORM 30","heter Fysstark utåt och ligger på fysstark.se, men behåller lagringen från tiden som FORM 30"); skriv('tests/regler.test.ts',t)
print('kvar av den gamla adressen:',[p for d,_,fs in os.walk(R) if 'node_modules' not in d and '/docs' not in d and '/dist' not in d for f in fs for p in [os.path.join(d,f)] if f.endswith(('.ts','.tsx','.html','.webmanifest','.js','.json','.md')) and 'form30.github.io' in open(p,encoding='utf-8').read()])
