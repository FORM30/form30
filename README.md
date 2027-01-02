# Fysstark

30 dagar · Kroppsvikt & Förbränning. React, TypeScript, Tailwind och Vite.

Appen hette FORM 30 till och med den 29 december 2026. Adressen, repot, databasen och det som sparas i telefonen
heter fortfarande `form30`. Byt inte det, då förlorar deltagarna sina uppgifter och installerade appar slutar fungera.

## Kom igång

    npm install
    npm run dev      # utveckling
    npm test         # regeltester
    npm run build    # färdig app i dist/

## Lägg ut appen

Appen ligger på GitHub Pages och databasen hos Supabase. Båda är gratis för en liten grupp.

1. Skapa ett publikt repo som heter `form30` på GitHub och lägg in projektet.
2. Kör `npm run release`. Den färdiga appen hamnar i `docs/`. Lägg in ändringen i repot.
3. Välj i repot Settings, Pages, Deploy from a branch, `main` och `/docs`.

Adressen blir `https://<användarnamn>.github.io/form30/`. En ny version läggs ut på samma
sätt: ändra, kör `npm test` och `npm run release`, lägg in i repot. Adressen är densamma.

Repot är publikt men innehåller inga hemligheter och inga uppgifter om deltagarna.

### Två adresser

Appen ligger på två adresser med samma databas. Konton och topplista är gemensamma.

- `https://form30.github.io/form30/` är den första adressen. Den ligger i det här repot, i `docs/`.
- `https://fysstark.se/` är den egna adressen. Den ligger i repot `FORM30/fysstark`, som bara har färdigbyggda filer.

Lägg alltid ut samma version på båda. Kör `npm run release:fysstark -- <mapp med klonen>` efter `npm run release` och
lägg in ändringen i båda repona. `scripts/fysstark.mjs` kopierar `docs/` och byter adressen i manifesten och i
delningsbilden. Allt annat i appen utgår från adressen den är öppnad på.

Sedan den 31 december 2026 flyttas alla till `https://fysstark.se/`. En telefon ser adresserna som två olika appar, så var
och en installerar på nytt, loggar in med sitt konto och tar sedan bort den gamla appen. Den första adressen visar vägen:

- Den som har appen eller ett konto där får sidan "Fysstark har en ny adress" (`src/components/Moved.tsx`), med sitt
  användarnamn och lösenordet bakom ögat. Finns lösenordet inte sparat går det att välja ett nytt direkt på sidan.
- "Fortsätt här så länge" finns alltid kvar, så att ingen blir utelåst. Sidan kommer tillbaka när appen startas, och när
  den öppnas igen efter en halvtimme. Den lägger sig aldrig över ett pågående pass eller fystest.
- Övriga besökare, till exempel från en gammal länk i Messenger, skickas direkt till den nya adressen (`src/main.tsx`).
- `hasMoved` i `src/config/address.ts` frågar först om den nya adressen svarar. Gör den inte det fungerar den gamla som
  förut. Den är alltså fortfarande en reserv.
- Notiserna i den gamla appen stängs av när man trycker på Öppna fysstark.se, och slås på igen om man väljer att stanna.

Ta inte bort den gamla sidan så länge någon har kvar den gamla appen. Telefonen har den sparad, så den skulle fortsätta i
sin sista version utan att visa vägen. Databasens logg visar vilken adress som används (`request.headers.referer`).

Knappen Bjud in delar alltid `https://fysstark.se/?inbjudan=<kod>` (`src/utils/invite.ts`), se Startsidan.

Domänen är köpt hos Strato och pekar på GitHub Pages sedan den 30 december 2026: A `185.199.108.153`, AAAA
`2606:50c0:8000::153` och `www` som CNAME till `form30.github.io`. Filen `CNAME` i repot `FORM30/fysstark` talar om för
GitHub vilken domän som gäller och får inte tas bort. GitHub förnyar certifikatet av sig självt, för både namnet med och
utan www. Efter en ändring av posterna kan ett nytt behöva begäras: ta bort `CNAME`, lägg in, vänta på bygget och lägg
tillbaka den. Den gamla adressen är dold för sökmotorer med `noindex` i `index.html`. `scripts/fysstark.mjs` tar bort raden för
fysstark.se, som ska synas. Sidan är anmäld i Google Search Console. Skriptet lägger dit filen som bekräftar det, `robots.txt` och `sitemap.xml`.

Den som skriver fel, till exempel `fysstark.se/form30`, leds till startsidan av `public/404.html`.

## Databas (konton, topplista och hejarop)

1. Skapa ett projekt på supabase.com.
2. Kör hela `supabase/schema.sql` i SQL Editor. Den kan köras igen, befintliga
   rader behålls.
3. Kopiera `.env.example` till `.env.production` och fyll i projektets URL och publika
   nyckel (anon eller publishable, aldrig service_role).
4. Kör `npm run release`.

Ett gratisprojekt pausas efter en vecka nästan utan användning. Uppgifterna finns kvar och
projektet startas igen på supabase.com. Appen fungerar under tiden och synkar efteråt.

## Från länken till appen

Fysstark är en webbapp som installeras från webbläsaren. Messenger, Facebook och andra appar öppnar
länkar i en egen webbläsare. Därifrån går det inte att installera, och det som sparas stannar där.
`hostApp` i `src/utils/platform.ts` känner igen dem och `OpenOutside.tsx` visar vägen ut innan man har
börjat. Knappen öppnar Chrome (`intent://`) eller Safari (`x-safari-https://`). Meta kan när som helst
stoppa en sådan länk, så anvisningen "Händer inget?" ska alltid finnas kvar på samma skärm.

Första sidan i en telefons webbläsare är alltid installationen (`InstallPage` i `Install.tsx`), även för
den som redan är inloggad. Den visas tills appen öppnas från hemskärmen eller man väljer "Fortsätt här i
webbläsaren", som sparas i `form30:webblasare`. Länken ut från Messenger slutar med `?installera` och visar
sidan på nytt.

Chrome och Samsungs webbläsare har en egen knapp för att installera, övriga får steg att följa. Chrome säger
till redan när installationen börjar. Därför frågar `followInstall` i `platform.ts` telefonen varje sekund
tills appen finns, och först då byts knappen till "Öppna Fysstark". Ingen webbsida kan starta en app utan ett
tryck. Länken öppnas i ett nytt fönster och utan avsändare (`noreferrer`), annars behåller Chrome den i
webbläsaren. Laddas `?oppna` ändå i webbläsaren gick det inte att öppna appen, och då visas hur man gör själv.

På iPhone finns ingen knapp att visa. Stegen anpassas efter Safaris version, för Dela har flyttat:
bakom tre prickar i iOS 26, och i sidmenyn till vänster om adressen från iOS 27. Där ligger Lägg till på hemskärmen bakom Visa mer. Appen på hemskärmen sparar för sig, skild från Safari. Därför skapas kontot först i appen. På
Android delar appen lagring med webbläsaren den installerades från. `adopt` i `src/state/store.ts` gör att två
öppna fönster aldrig skriver över varandra.

När länken delas visas en bild och en kort text. De står i `index.html` (`og:`) och bilden är
`public/media/dela.png`, 1200 × 630. Messenger och Facebook sparar förhandsvisningen per adress. "Bjud in"
under Deltagare delar en adress med tillägg och får alltid den nya bilden. Ange inte `og:url` eller `canonical`, för då
kan inbjudans kod falla bort. Har bilden bytts kan den gamla rensas på
developers.facebook.com/tools/debug med Scrape Again. Texten i inbjudan står i `src/utils/invite.ts`.

## Startsidan och inbjudan

fysstark.se visar en startsida för den som inte är med. Den ligger färdig i `index.html`, så att Google kan läsa den, och appen
startar inte bakom den. Ett skript i samma fil väljer väg innan något visas (`data-entry` på `html`):

- `app`: den som har ett konto i telefonen, kommer med inbjudningslänken, kommer från den gamla adressen eller öppnar en genväg.
  `form30:inbjuden` i localStorage kommer ihåg det.
- `logga-in`: den som trycker på Logga in på startsidan. Då går det varken att titta runt eller att skapa ett konto.
- `start`: alla andra. Manifestet tas bort, så att startsidan inte går att installera som app.

På iPhone delar appen på hemskärmen inte lagring med Safari. Där gäller därför: installerad via inbjudan öppnar `./`, installerad
via Logga in öppnar `./?logga-in` (`manifest-logga-in.webmanifest`) och en genväg till startsidan öppnar `./?start`.

Koden står i `src/config/invitation.ts` och ligger öppet i appen. Den håller ute den som råkar hitta sidan, men databasen kräver
den inte ännu. När databasen gör det ska länkar med den här koden fortsätta att fungera. Testversionen har ingen startsida.

## Visningsläge

Den som har fått en inbjudan kan titta runt i appen utan konto. Knappen "Titta runt först" finns på installationssidan, på sidan
som visas inne i Messenger och i välkomstguiden. `src/utils/viewing.ts` håller reda på läget, som gäller fliken i webbläsaren
(`form30:visning` i sessionStorage). `src/components/Viewing.tsx` har raden längst ner, frågan om konto och det som visas i
stället för topplistan. Den som har ett konto berörs aldrig.

- Allt som sparar eller startar något kontrollerar först `needsAccount()`. Nya knappar av det slaget ska göra det också.
- Topplistan och veckomålet är dolda och hämtas inte heller till telefonen utan konto (`syncNow` i `src/sync/sync.ts`).
- Utveckling visar ett påhittat exempel (`src/data/example.ts`). Det skickas bara till fliken och hamnar aldrig i lagringen.
- "Skapa konto" leder till första sidan: installationen i en telefons webbläsare, vägen till Safari eller Chrome inne i
  Messenger och annars direkt till formuläret.

## Appikonen

Ikonen ritas i `public/icon.svg`. `icon-192.png`, `icon-512.png` och `apple-touch-icon.png` (180) är samma bild.
`public/icon-rund.svg` och `icon-rund-512.png` är varianten för startskärmen på Android, som beskär kanterna. Där ska
allt viktigt ligga inom en cirkel på 80 % av bredden. Byts bilden ska siffran efter `?` i båda manifesten och i
`index.html` höjas, annars märker telefonerna inte ändringen.

Byts namnet eller ikonen visar Android en ruta med knapparna OK och Avinstallera app, oftast inom något dygn.
Förvarna gruppen, så att ingen avinstallerar av misstag. Bytet sker sedan när telefonen laddas på wifi. På iPhone
byts de först när appen läggs till på nytt. `OLD_NAME` i `src/utils/platform.ts` talar om det gamla namnet för den
som letar efter ikonen. Ta bort den när alla har fått den nya.

## Genvägar på ikonen

Håller man inne ikonen på Android visas Dagens pass, Registrera steg och Topplistan. De står i
`shortcuts` i båda manifesten och tas om hand i `src/utils/launch.ts`. Android visar högst tre. En ändring
når telefoner som redan har appen inom något dygn, när appen är stängd och telefonen laddas på wifi.
iPhone har inga sådana genvägar för webbappar.

## Surfplatta

Vyn går inte att nypa större (`maximum-scale` i `index.html` och `touch-action` i `src/index.css`). Flikarna hamnar
annars utanför skärmen. Den som behöver förstora använder telefonens egen förstoring.

Vyerna är desamma som på telefonen men förstoras så att de fyller skärmen (`zoom` i `src/index.css`).
Liggande får flikarna två spalter (`wide:`) och spelaren bild och klocka bredvid varandra (`lying:`).
Telefoner hålls stående. Surfplattor får `manifest-platta.webmanifest`, där skärmen får rotera. Ändra alltid
båda manifesten. Stora surfplattor från Samsung uppger att de är Linux-datorer och känns igen med
`hiddenAndroid` i `src/utils/platform.ts`.

## Pushnotiser

1. Lägg in raderna `VAPID_SUBJECT` (appens https-adress), `CRON_SECRET` (en lång slumpad
   text) och `FUNCTION_URL` (`https://PROJEKT.supabase.co/functions/v1/form30-push`) i
   tabellen `form30_config`.
2. Lägg upp funktionen `form30-push` utan JWT-kontroll. Den skyddas av `CRON_SECRET`.
3. Kör `supabase/cron.sql`. Vid första körningen skapar funktionen `VAPID_PUBLIC_KEY` och
   `VAPID_PRIVATE_KEY` i samma tabell.
4. Lägg den publika nyckeln i `.env.production` som `VITE_VAPID_PUBLIC_KEY` och kör
   `npm run release`. Den privata nyckeln får aldrig läggas i repot.

Notiser kan inte vara på från början: telefonen kräver ett tryck och ett godkännande. Därför kommer frågan
(`ReminderDialog.tsx`) direkt efter inloggningen i en nyinstallerad app, en gång per installation (`form30:notiser` i
telefonens lagring, inte i kontot). I en vanlig webbläsare kommer den först efter det första passet. Efter en utloggning
är notiserna av, och då ställs frågan på nytt.

Byt inte VAPID-nycklar senare. Då måste alla slå på notiser igen.

Android glömmer tillståndet när appen tas bort och installeras på nytt. Valet ligger kvar i appen men inga notiser
kommer. Därför visar Profil "På" bara när telefonen också tillåter dem (`usePermission` i `src/utils/push.ts`), och
`ReminderDialog.tsx` frågar en gång om de ska slås på igen.

Funktionen skickar till alla samtidigt. Databasen väntar bara några sekunder på svaret, och en mottagare som
inte svarar får inte stoppa de andra.

## Om något går fel

Fystestet sparas direkt när den sista övningen är ifylld. Ett utkast i telefonen med alla övningar ifyllda öppnas igen
när appen startar (`isFilledIn` i `FitnessTest.tsx`), så att ett osparat test från en äldre version inte går förlorat.

Fel antal steg ändras eller raderas i `StepsForm.tsx`, som är samma under Träna och Schema.

Ett oväntat fel visar en ruta med knappen "Öppna igen" (`src/components/Crash.tsx`) i stället för en tom skärm. Startar
appen inte alls visar `index.html` en kort text efter tio sekunder. Uppgifterna ligger kvar i båda fallen.
Har en uppgift i telefonen fel form ersätts bara den, av `read` i `src/state/store.ts`.

## Uppdatera utan att störa deltagarna

- Uppgifterna ligger i telefonen och i databasen, inte i appens filer. En ny version
  ändrar dem inte.
- Prova ändringen i testversionen (`npm run build:preview`) innan den läggs ut.
- Byt aldrig adressen. Inloggningen och notiserna i telefonen hör ihop med den.
- Telefonen hämtar den nya versionen i bakgrunden när appen öppnas. Den tas i bruk efter några sekunder om man
  inte har rört skärmen, annars när appen lämnas eller startas nästa gång, utan någon fråga. Ett pågående pass,
  en öppen vy eller en påbörjad inmatning avbryts aldrig.
- Den som öppnar en delad länk (`?fysstark`, `?inbjudan` eller `?installera`) får den nya versionen inom några
  sekunder, även när webbläsaren har en av de första versionerna sparad. De bytte annars först när fliken stängdes,
  och då hamnade det gamla namnet på hemskärmen. Se `hurry` i `public/sw.js`. Appen på hemskärmen berörs inte.
- Databasen: lägg till fält och funktioner, men ta inte bort eller byt namn på det som
  äldre versioner använder. Nya fält till topplistan läggs i `stats` i `form30_save`.
- Lagrade uppgifter: nya fält får standardvärden i `defaultData`. Byt aldrig betydelse
  på ett befintligt fält.

## Gruppens dag 1 och ny start för alla

Alla börjar samma dag, `GROUP_START` i `src/logic/program.ts` (måndag 4 januari 2027). Det som görs innan är på prov:

- Den som installerar till och med den dagen får den som dag 1. Ingen kan välja en annan.
- Knappen Prova appen under Träna ger en vanlig omgång från i dag. Den som har en sådan ser Provperiod i sidhuvudet.
- När dagen är här nollställs provomgången i telefonen, även utan nät (`continued` i `src/state/store.ts`).
- Samma natt nollställer ett bokat jobb topplistan i databasen och höjer omgångens nummer (`supabase/cron.sql`). Då
  börjar även telefoner med en äldre version om, och inga gamla poäng kan skickas in.
- Inget räknas före dag 1 (`canRecord`).

Den som installerar efter gruppens dag 1 följer ändå gruppens schema (`groupSeason`), så att alla har samma pass samma
dag. `joined` i `AppData` visar att personen kom med senare. Den egna startdagen lagras inte utan räknas fram av
`startDay` i `src/logic/scoring.ts`: dagen då det första fystestet gjordes, eller det första passet i barnläge, och i dag
tills dess. Dagarna före den (`DayState.before`) är inte missade och kan inte tas igen, men steg som är loggade då ger
poäng. Den som inte har börjat alls gör alltid ett fystest först, även när nästa test är nära (`placeTests`).

Det första kontot som skapas ansvarar för gruppen och ser "Ny start för alla" under Profil,
Konto. Topplistan nollställs direkt i databasen (`form30_restart`). Varje telefon nollställer
sig själv nästa gång den har nät (`src/sync/round.ts`) och behåller konto och inställningar. Har telefonen redan samma
dag 1 ligger det som är loggat från och med den dagen kvar (`restarted`).
Byt ansvarig i tabellen `form30_accounts`, kolumnen `leader`.

## Radera en deltagare

Den som ansvarar för gruppen ser alla andra konton under Profil, Konto. `form30_member_remove` tar bort
kontot, den krypterade kopian, raden i topplistan, hejarop, notiser och personens feedback.
Raden kopplas till kontot när telefonen sparar den (`key` i `form30_save`, kolumnen `participant`).
Det som är loggat ligger kvar i personens egen telefon och följer med om ett nytt konto skapas där.

## Användning

Den som ansvarar för gruppen ser under Profil, Konto, "Visa användningen" vem som använder appen och hur ofta de
senaste sju dagarna. Appen hämtar kontots uppgifter varje gång den öppnas (`form30_backup_load`), och då räknar
databasen upp `form30_visits`, en rad per konto och dag. Det gäller även telefoner med en äldre version. En ny gång
räknas efter en halvtimmes uppehåll. Raderna tas bort efter 30 dagar och när kontot raderas. Inget om vad som görs i
appen sparas.

## Säsongsbyte

Efter dag 30 börjar nästa säsong av sig själv och inget nollställs. Streaken fortsätter över bytet
(`previousSeason` i `src/logic/scoring.ts`).

Överst under Utveckling, Fystest visar `ThenNow.tsx` säsongens första och senaste test som staplar (`thenNow` i
`src/logic/fitness.ts`). Fystesten från alla säsonger sparas i `history`. Under Utveckling, Fystest visas från säsong 2 även Sedan starten: det
första, bästa och senaste resultatet i varje övning (`sinceStart` i `src/logic/fitness.ts`).

## Börja om själv

Alla ser "Börja om" under Profil. Den som ansvarar för gruppen har samma val under Konto, "Nollställ
bara mig". Det nollställer bara den egna profilen (`startOver` i
`src/state/store.ts`) och gäller på personens alla enheter. Schemat är fortfarande gruppens, och den nya startdagen är
dagen då fystestet görs.

## Feedback

"Lämna feedback" under Profil, Regler & FAQ skickar text och högst tre skärmbilder till tabellen
`form30_feedback`. Den som ansvarar för gruppen läser dem på samma sida. Bilderna krymps i
telefonen (`src/utils/image.ts`). Text och bilder är inte krypterade.

Enheten är förvald (Apple, Android eller Dator). Modell, system, webbläsare, skärmstorlek och appens
version läses av i `src/utils/device.ts` och visas för den som skickar. iPhone lämnar inte ut modellen.

Den som ansvarar för gruppen får en notis direkt när något kommer in, om pushnotiser är på.
Telefonen anmäler sig själv varje gång appen startar (`form30_push_feedback`). Utskicket startas av
en utlösare i `supabase/cron.sql`. Notisen öppnar inkorgen, och en prick på Profil visar att något är
oläst. Valet "Ny feedback" under Profil, Notiser stänger av notisen.

I inkorgen markeras det som ska göras med Åtgärda, gärna med en kommentar. "Skicka till Claude" öppnar
chatten vars adress står i `form30_config` (`CLAUDE_URL`), annars en ny chatt med en färdig text. Claude läser posterna i databasen och följer avsnittet Feedback i
`CLAUDE.md`. `working` visar att arbetet har börjat. När något är gjort sätts `done` och en kort
förklaring i `reply`. Den visas under Klara och skickas som notis till den som ansvarar för gruppen.

## Lättare varianter

Varje övning har en lättare variant i `EASIER` i `src/data/exercises.ts`, med egen rörelse i
`src/data/moves.ts` under `latt-<id>`.

## Konton och synk

Man loggar in med användarnamn och lösenord. Lösenordet lämnar aldrig telefonen: ur det
räknas ett bevis för databasen och en nyckel som låser upp kontots återställningskod
(PBKDF2, `src/logic/account.ts`). Koden krypterar alla uppgifter (AES-GCM) innan de skickas.
Ingen, inte heller den som sköter databasen, kan läsa dem eller återskapa en kod.

Användarnamnet visas som det skrevs, men databasen har det med små bokstäver (`loginName`), så att det inte spelar
någon roll vid inloggning. Ögat i lösenordsfälten (`PasswordInput.tsx`) visar det man skriver just då.

För- och efternamn fylls i när kontot skapas, så att den som ansvarar för gruppen vet vem som är vem. Det ligger okrypterat
på kontot (`full_name` i `form30_accounts`) och lämnas bara ut till kontot självt och till den ansvarige, genom
`form30_members` och `form30_usage`. Det ingår aldrig i raden till topplistan. Konton från tiden innan saknar namnet, och
då frågar appen när den öppnas tills det är ifyllt (`FullNameDialog.tsx`). Nya konton skapas med `form30_signup`.
`form30_account_create` finns kvar för telefoner med en äldre version.

Under Profil, Konto, visas det nuvarande lösenordet som asterisker, och ögat visar det. Därför sparas det i telefonen
(`account.password`) vid nytt konto, inloggning och byte. `account` ingår aldrig i kontots kopia, i filen eller i
topplistan. Har lösenordet bytts på en annan enhet skiljer sig saltet från databasens, och då glöms det här
(`checkPassword`). Den som loggade in före den versionen byter lösenord en gång för att kunna visa det.

Telefonen sparar alltid lokalt först. Varje kopia har ett versionsnummer. Har en annan enhet
hunnit före hämtas den versionen, ändringarna slås ihop (`src/logic/merge.ts`) och sparas igen.

Tio felaktiga lösenord i rad låser inloggningen i 15 minuter. Högst 100 konton kan skapas.
Gränserna finns i `supabase/schema.sql`.

Utan databas (testversionen) finns inga konton. Då visar listan bara den egna raden. Endast namn, poäng, antal pass,
streak, snittpoäng, stegsnitt, antal utmärkelser, veckans genomförda dagar och
extra antal till veckomålet skickas. Fystestets resultat ingår aldrig.

Den publika nyckeln följer med appen. Den som har den kan lägga till egna rader
i listan men inte ändra andras. Dela därför bara länken med gruppen.

## Animationer och egna videor

Alla 23 övningar har en inbyggd, ritad animation. Rörelserna finns i
`src/data/moves.ts` och kroppens geometri i `src/logic/figure.ts`. Vill du visa egna filmer i stället, lägg filer i
`public/media/` och peka på dem i `src/config/media.ts`. `.mp4`, `.webm`, GIF och
Lottie stöds. GIF har ingen hastighetsstyrning.

## Träningsspelaren

Ett genomfört pass ligger kvar i telefonen (`form30:klart`) tills man har valt Spara pass eller
Spara inte. Stängs appen innan dess kommer frågan tillbaka, i högst 72 timmar. Ett pågående pass sparas i
`form30:pagar`. Stänger telefonen appen medan man är i en annan app fortsätter passet där klockan är när man är
tillbaka inom tio minuter, eller inom en timme om det var pausat. Med liggande
telefon visas animationen till vänster och klockan till höger (`.player` i `src/index.css`).

I fystestet räknar man själv. `src/data/fitness.ts` säger hur varje övning mäts: `antal` utan klocka,
`minut` på 60 sekunder eller `tid` när appen tar tiden. Där ändras även den frivilliga vilan.
`TEST_ORDER` är ordningen man gör övningarna i. Ordningen i `MOMENTS` är den som resultaten sparas i och får inte ändras.
Efter vilan startar nästa övning av sig själv, utan extra nedräkning. Alla pass och test går att pausa.
Vilan är 90 sekunder för att testet ska ta cirka 15 minuter (`TEST_MINUTES`), lika länge som ett pass.
När testet är sparat visas en avslutande sida, och först därefter eventuella utmärkelser. Ett sparat test visas utan
fält. Siffrorna ändras efter Ändra resultat.

## Dagens läge

Det som ska locka tillbaka varje dag räknas ut i `src/logic/today.ts` och visas utan att något extra sparas:

- De 30 strecken under Träna (`DayLine`) och ringen efter ett pass (`DayRing`, båda i `src/components/Days.tsx`). Ett streck
  per dag: genomförd, sjukdag, i dag, kan tas igen, missad eller kvar. På skärmar under 660 punkter visas inte strecken.
- Raden högst upp säger vilka som är klara i dag (`groupLine`). Före dag 1 står hur många som är med.
- Lågan vid antalet dagar i rad tänds när dagens pass är gjort eller dagen är en sjukdag.
- Raden under passets namn, till exempel "Nu kan du gå om Susanne." (`reward`), visas bara när det är något särskilt.
- Knappen Rädda streaken visas när ett missat pass kan laga en bruten streak på minst tre dagar (`rescue` i `src/state/store.ts`).
- Sidan efter passet (`src/components/Finish.tsx`) visar vad passet gav innan det är sparat. `passLine` väljer en enda mening.
- På iPhone visar ikonen en etta tills dagens pass är gjort (`src/utils/badge.ts`). Den hör ihop med den dagliga påminnelsen.

Träna ska få plats utan rullning. Lägg inte till rader där utan att mäta på låga skärmar.

## Tillbakaknappen på Android

Den stänger den översta rutan, går sedan till föregående flik och frågar på Träna innan appen stängs.
Koden finns i `src/utils/backButton.ts`. En ny ruta behöver bara `role="dialog"` och attributet
`data-back` på knappen som stänger den. `data-stay` med en kort text används när man måste välja först.
På iPhone finns ingen sådan knapp, så där är inget ändrat.

## Tal och pip

Rösten säger bara Kör och Vila: `kor.mp3` och `vila.mp3` i `src/assets/rost/`. De är gjorda
med rösten Lisa (Piper, `sv_SE-lisa-medium`). Byt ut en fil med samma namn för att ändra
ljudet, till exempel mot en egen inspelning. Tonerna finns i `src/utils/audio.ts`.

Ljudet ska aldrig pausa musik från en annan app. Därför spelas allt med Web Audio. Använd inte `<audio>` eller `<video>`
med ljud, för då tar Chrome på Android över ljudet från till exempel Spotify. I Safari sätts `audioSession` till `ambient`.

## Utmärkelser

Gränserna ändras i `src/data/medals.ts`. Texterna bakom infosymbolen finns i
`src/data/info.ts`.

Poängmedaljen (`POINT_MEDAL`) ligger för sig, räknas på den bästa säsongen och delas i raden som `stats.pointMedal`.
Den ingår inte i antalet utmärkelser.

Kartan över Skåneleden under Utveckling räknas ur alla steg (`src/logic/trail.ts`) och delas inte. Slingan och källorna
beskrivs i `src/data/trail.ts`. OpenStreetMap ska nämnas där kartan förklaras, så behåll raden i `info.ts`.

Stegen ger högst 50 p per dag. Den som går mest gynnas på andra sätt: flest steg avgör vid lika, och den med högst
snitt får märkningen Flest steg i topplistan. Utmärkelsen med samma namn räknas ut i telefonen ur gruppens rader
(`stepWins` i `src/logic/steps.ts`) och sparas som ISO-veckor i `stepWins`. Den delas ut från tisdagen till den som var
med från måndagen.

## Gemensamt veckomål

Övningar och mål per person ändras i `src/data/teamGoals.ts`. Ändra då även texterna i `faq.ts` och `info.ts`,
testerna säger till om de skiljer sig. Målet räknas på aktiva deltagare (`activeCount` i `src/logic/team.ts`):
de som har loggat något den här eller förra veckan, och de som började den här veckan. Då går målet att nå även om
någon slutar. Nivån är vald så att det räcker om ungefär hälften bidrar.

## Vikt, midjemått och diplom

Vikt, midjemått, längd och ålder ingår aldrig i topplistan. De finns bara i telefonen
och i kontots krypterade kopia. Loggen visas inte i barnläge eller om åldern är under 18. Diplomet ritas
i `src/utils/diploma.ts` och finns när dag 30 är genomförd eller har passerat.

## Hejarop

Kräver databasen. De som missade gårdagen visas under topplistan, oavsett placering. Mottagaren
får en notis om de är påslagna, och ser annars hejaropet nästa gång appen öppnas.

## Var finns vad

| Mapp | Innehåll |
| --- | --- |
| `src/tabs/` | En fil per flik |
| `src/components/` | Träningsspelare, fystest, bibliotek, extra träning, media |
| `src/data/` | Övningar, fystest, FAQ |
| `src/logic/` | Passupplägg, timer, poäng, topplista |
| `src/state/` | Lagring i localStorage |
| `src/sync/` | Konto, topplista och synk |
| `supabase/` | Databasschema |

## Tolkningar där kravlistan inte gav besked

- Varje helt tusental steg ger 5 p, högst 50 p vid 10 000 steg (`stepPoints`). Varje dag räknas för sig.
  Den tidigare Stegbanken är borttagen. Alla steg räknas i topplistans snitt och när två har lika poäng.
- Arbete och vila är alltid en minut tillsammans: 30/30 dag 1–7, 35/25 dag 8–14 och 40/20 från dag 15 och i
  senare säsonger (`workSeconds` i `src/logic/program.ts`). Vuxen kör 3 varv och barn 2, med 5 övningar. Vilan
  mellan varven räknas ut så att passet blir exakt 15 eller 10 minuter. Lugna pass har egna tider.
- Animationernas takt (`tempo` i `src/data/exercises.ts`) är normal träningstakt, till exempel 26 knäböj per minut.
- Ett missat pass kan tas igen i två dagar (`LATE_DAYS`): 90 p dagen efter och 80 p två dagar efter
  (`pointsForPass`).
  Antalet dagar för sent sparas i `late` när passet startas, så att ett pass över midnatt räknas i tid.
  Dag 29 och 30 kan tas igen även när nästa säsong har börjat.
- Fystestet är obligatoriskt i vuxenläge. Ett missat test ligger kvar i stället för dagens pass tills det är gjort
  (`placeTests` i `src/logic/scoring.ts`) och ger 100 p den dagen. Dagen sparas i `date` i resultatet. Så länge är
  passen från testets egen dag låsta (`locked`). Extra pass går alltid att köra. Den som redan har kört pass efter
  testets dag, i en äldre version eller i barnläge, tvingas inte i efterhand men kan ta igen testet som ett vanligt
  pass. Tre dagar före nästa test faller ett missat test bort. Dag 30 följer med över säsongsbytet, och diplomet
  väntar på det.
- Extra träning (Extra pass, powerwalk, cykling, löpning och egna) ger inga poäng och ersätter
  inte ett missat pass. Den tidigare Passbanken är borttagen. Fältet `passbank` ligger kvar för
  telefoner med en äldre version och visas som extra träning.
- Topplistan visar topp 10 och den egna platsen. Vid lika avgör stegen (`src/logic/ranking.ts`).
- Den som inte har några poäng i listan och inte har öppnat appen på tre dagar visas bara under Visa alla (`isIdle`).
  Telefonen skickar datumet som `seen` i `stats`. Saknas det räknas dagarna från startdagen.
  Prickarna är veckans dagar. Dagar innan personen började (`since`) visas som streck.
- Dag 7, 14, 22 och 29 är återhämtning (`RECOVERY_DAYS`). De är lika långa som andra pass.
- I vuxenlägets vecka 3 och 4 har högst hälften av passen hårda hopp. Det testas i `tests/`.
- Från säsong 2 är dag 1 ett lugnt pass för vuxna, eftersom testet på dag 30 gjordes dagen innan.
  Det senaste resultatet visas som startvärde (`withBaseline` i `src/logic/fitness.ts`).
- Steg kan fyllas i för alla passerade dagar i säsongen under Schema, och för gårdagen under
  Träna. Görs det efter ett säsongsbyte räknas den avslutade säsongen om (`recount`).
- Notisen om veckans vinnare skickas på måndagen kl. 12, så att söndagens steg hinner fyllas i.
- Topplistan använder kalenderveckor, måndag till söndag. Passerade dagar utan steg räknas som 0.
- En sjukdag ger inga passpoäng, bryter inte streaken och räknar stegen.
- Ett pass räknas på sin egen dag, upp till två dagar i förväg (`ADVANCE_DAYS`) eller två dagar
  i efterhand (`LATE_DAYS`). Körs det en annan dag räknas det som extra träning.
- Säsong 2 visas från dag 21 (`NEXT_SEASON_DAY`). Efter dag 30 fortsätter nästa
  omgång av sig själv med samma upplägg. Poäng och historik ligger kvar.
- Klockan i pass och fystest fortsätter när man byter app. Den bygger på tidsstämplar och räknar ikapp om
  telefonen har stoppat sidan. Bara Pausa stannar den.
- Ett pass räknas som genomfört även om man hoppar framåt med "Nästa".
