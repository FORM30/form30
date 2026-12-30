# Flytta appen till fysstark.se

Förberett och provat den 30 december 2026, men inte utlagt. Grenen påverkar inte appen, som läggs ut från `main`.

En ny adress är en ny app för telefonen. Alla installerar om, loggar in med samma namn och lösenord och slår på notiser
igen. Konton, poäng och rollen som ansvarig ligger i databasen och följer med.

1. Lägg ut den här grenens ändringar i `src` några dagar före bytet. Sidan `Moved.tsx` visas i den gamla appen först när
   den nya adressen svarar (`hasMoved` i `src/config/address.ts`).
2. Peka domänen mot GitHub Pages: A-posten till 185.199.108.153 och AAAA-posten till 2606:50c0:8000::153. Skickar domänen
   vidare till den gamla adressen ska det stängas av först.
3. Kör `python3 adressbyte/byt_adress.py .` och lägg ut. Skriptet byter adressen i manifesten, delningsbilden och
   testerna och lägger till `CNAME`. Uppdatera README och CLAUDE.md för hand.
4. Vänta tills https://fysstark.se/ svarar med giltigt certifikat. Slå på Enforce HTTPS i repots inställningar för Pages.
5. Skicka den nya länken till alla.

`flytt.py` är provet av hela bytet med två låtsasadresser. Det bygger på testmiljön som användes då.

Har domänen använts för att skicka vidare till den gamla adressen ska det ha gjorts med 302, aldrig 301. Webbläsare minns
en 301 för alltid, och då skulle de två adresserna skicka besökaren fram och tillbaka.
