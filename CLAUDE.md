# Arbetsregler för FORM 30

- Vid justeringar: gör enbart kirurgiska ändringar i de specifikt berörda filerna.
- Rör aldrig design, layout, FAQ eller andra komponenter som inte uttryckligen ska ändras.
- Språket i appen är korrekt, saklig svenska. Inga emojis. Endast tunna linjeikoner.
- Kör `npm test` och `npm run build` efter ändringar.
- Ändringar i databasen och i sparade uppgifter ska fungera för telefoner med en äldre version. Se "Uppdatera utan att störa deltagarna" i README.
- Lägg ut en ny version: `npm test`, `npm run release`, lägg in i repot. Byt aldrig adress eller VAPID-nycklar.
- Lösenord och återställningskod får aldrig skickas till databasen eller loggas.
- Fält i `AppData` slås ihop mellan enheter. Nya listor ska ha poster med `id`.
