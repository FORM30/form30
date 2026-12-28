/* Korta förklaringar bakom infosymbolen. Hela reglerna finns i src/data/faq.ts. */
export const INFO = {
  pass: ['Dagens pass', 'Dagens pass öppnas med en översikt. Där startar du och väljer uppvärmning, tal, pip och lättare övningar.', 'Ett genomfört pass ger 100 p. Du kan göra det upp till två dagar i förväg under Schema.', 'Dag 7, 14, 22 och 29 är lugna rörlighetspass för återhämtning. De ger också 100 p.'],
  test: ['Fystest', 'Dag 1, 15 och 30 ersätter fystestet passet. Det har 6 moment med 2–3 minuters vila emellan.', 'Resultaten är privata. De visar din egen utveckling och ger alltid 100 p, oavsett hur många du klarar.'],
  poang: ['Dagens poäng', 'Pass eller fystest ger 100 p. Stegen ger upp till 50 p. Högst 150 p per dag.', 'Extra pass och aktiviteter ger inga poäng direkt, men kan sparas i Passbanken för en dag du missar.'],
  sjuk: ['Sjukdag', 'En sjukdag ger inga passpoäng men bryter inte din streak.', 'Registrerade steg räknas som vanligt.'],
  lage: ['Vuxen eller barn', 'Vuxen: 15 minuter per pass och fystest dag 1, 15 och 30.', 'Barn: 10 minuter per pass, kortare arbete och inget fystest. Vikt och BMI visas inte.', 'Båda ger 100 p per pass. Du kan byta när du vill, och det du redan har gjort ligger kvar.'],
  bank: ['Passbank', 'Spara upp till 3 extra pass och använd dem för en dag du missar.', 'Ett reservpass ger 100 p när det används. Det kan inte ersätta ett fystest.'],
  steg: ['Steg och Stegbank', 'Skriv in dagens totala antal. Sparar du igen ersätts värdet.', 'Varje helt tusental steg ger 5 p. 5 000 steg ger 25 p och 10 000 ger 50 p, vilket är högst per dag.', 'Steg över 10 000 fyller på svagare dagar samma vecka, där de ger mest poäng.'],
  lista: ['Topplista', 'Vid lika poäng eller pass går den med flest steg före. Steg visas som snitt per dag.', 'Listan visar topp 10. Din egen plats syns alltid, och du kan visa alla. 30 dagar betyder de senaste 30 dagarna.', 'Prickarna visar vilka dagar i veckan som är genomförda. Knappen Heja visas för den som missade gårdagen. Resultaten från fystestet visas aldrig.'],
  mal: ['Gemensamt veckomål', 'Skriv in det du gör utöver passen. Allas antal räknas ihop, måndag till söndag.', 'När alla fyra målen är nådda får alla som har bidragit utmärkelsen Veckomål. Det ger inga poäng.'],
  kropp: ['Vikt och midjemått', 'Vikten varierar från dag till dag. Trenden över flera veckor säger mer än enskilda värden.', 'Logga så ofta eller sällan du vill.', 'BMI är vikten i kg delad med längden i meter i kvadrat. Det skiljer inte på muskler och fett, så midjemåttet är ett bra komplement.'],
} as const;
