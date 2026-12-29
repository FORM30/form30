import type { Category, Load } from '../types';

export interface Exercise {
  id: string;
  name: string;
  category: Category;
  load: Load;
  /** Sekunder per repetition i animationen, i normal träningstakt. Stegvisa övningar räknas per steg eller sida. */
  tempo: number;
  hold?: boolean;
  /** Övningen görs på en sida i taget. Spelaren säger till vid halva tiden. */
  sides?: boolean;
  tips: [string, string];
}

const ex = (
  id: string, name: string, category: Category, load: Load, tempo: number,
  tips: [string, string], hold = false,
): Exercise => ({ id, name, category, load, tempo, tips, hold });

export const EXERCISES: Exercise[] = [
  ex('krysshopp', 'Krysshopp', 'Puls', 'kondition', 0.9,
    ['Landa mjukt på främre delen av foten med lätt böjda knän.', 'För armarna hela vägen upp och håll bålen spänd.']),
  ex('hoga-knan', 'Höga knän', 'Puls', 'kondition', 0.5,
    ['Lyft knäna till höfthöjd och håll överkroppen upprätt.', 'Arbeta aktivt med armarna och landa lätt.']),
  ex('bergsklattrare', 'Bergsklättrare', 'Puls', 'bal', 0.7,
    ['Håll händerna rakt under axlarna och kroppen i en rak linje.', 'Dra ett knä i taget mot bröstet utan att höften lyfter.']),
  ex('plankhopp', 'Plankhopp', 'Puls', 'bal', 1,
    ['Hoppa isär och ihop med fötterna från planka.', 'Håll höften stilla och spänn mage och säte.']),
  ex('bjorngang', 'Björngång', 'Puls', 'helkropp', 1.2,
    ['Stå på händer och tår med knäna strax ovanför golvet.', 'Flytta motsatt hand och fot samtidigt och håll ryggen plan.']),
  ex('halva-burpees', 'Halva burpees', 'Puls', 'helkropp', 2.8,
    ['Sätt händerna i golvet och hoppa bak till en stabil planka, utan armhävning.', 'Hoppa in med fötterna, hoppa upp och klappa över huvudet.']),
  ex('hela-burpees', 'Hela burpees', 'Puls', 'helkropp', 3.4,
    ['Sänk bröstet mot golvet med spänd bål och pressa upp.', 'Hoppa in med fötterna, hoppa upp med sträckta armar och klappa över huvudet.']),
  ex('knaboj', 'Knäböj', 'Ben', 'ben', 2.3,
    ['Stå axelbrett och för höften bakåt och nedåt.', 'Håll hälarna i golvet och knäna i linje med tårna.']),
  ex('knabojshopp', 'Knäböjshopp', 'Ben', 'ben', 1.8,
    ['Gå ned i knäböj och skjut ifrån explosivt.', 'Landa mjukt och gå direkt in i nästa repetition.']),
  ex('sumoknaboj', 'Sumoknäböj', 'Ben', 'ben', 2.4,
    ['Stå brett med tårna något utåt.', 'Håll bröstet upp och pressa knäna utåt.']),
  ex('utfall-framat', 'Utfall framåt', 'Ben', 'ben', 2.4,
    ['Ta ett långt steg framåt, sänk bakre knät mot golvet och byt ben varje gång.', 'Håll överkroppen upprätt och främre knät över foten.']),
  ex('bakatutfall', 'Bakåtutfall', 'Ben', 'ben', 2.4,
    ['Kliv bakåt, sänk höften rakt ned och byt ben varje gång.', 'Pressa genom främre hälen när du reser dig.']),
  ex('utfallshopp', 'Utfallshopp', 'Ben', 'ben', 1.5,
    ['Börja i utfall och byt ben i luften.', 'Landa mjukt och håll överkroppen stabil.']),
  ex('hoftlyft', 'Höftlyft', 'Ben', 'ben', 2.4,
    ['Ligg på rygg med fötterna nära sätet och pressa genom hälarna.', 'Spänn sätet i toppläget utan att svanka.']),
  ex('armhavningar', 'Armhävningar', 'Överkropp', 'overkropp', 2.4,
    ['Placera händerna något bredare än axlarna.', 'Håll kroppen rak och sänk bröstet mot golvet.']),
  ex('rygglyft', 'Rygglyft', 'Överkropp', 'rygg', 2.5,
    ['Ligg på mage och lyft bröst, armar och ben samtidigt.', 'Håll blicken i golvet och nacken i linje med ryggen.']),
  ex('tricepsdips', 'Tricepsdips', 'Överkropp', 'overkropp', 2.4,
    ['Sätt händerna på kanten av en stadig stol eller bänk.', 'Böj armbågarna rakt bakåt och håll axlarna sänkta.']),
  ex('axelklapp', 'Planka med axelklapp', 'Överkropp', 'overkropp', 1.4,
    ['Stå i hög planka med fötterna höftbrett isär.', 'Klappa på motsatt axel utan att höften vrider sig.']),
  ex('planka', 'Planka', 'Bål', 'bal', 4,
    ['Håll armbågarna under axlarna och kroppen i en rak linje.', 'Spänn mage och säte och andas jämnt.'], true),
  ex('sidoplanka', 'Sidoplanka', 'Bål', 'bal', 4,
    ['Håll armbågen under axeln och höften lyft.', 'Byt sida efter halva intervallet.'], true),
  ex('situps', 'Sit-ups', 'Bål', 'bal', 2.4,
    ['Böj knäna och håll fötterna i golvet.', 'Rulla upp kontrollerat utan att dra i nacken.']),
  ex('benlyft', 'Benlyft', 'Bål', 'bal', 3.2,
    ['Ligg på rygg och pressa ländryggen mot golvet.', 'Sänk benen långsamt utan att ländryggen lyfter.']),
  ex('cykelcrunches', 'Cykelcrunches', 'Bål', 'bal', 1.4,
    ['För armbågen mot motsatt knä med vridning från bålen.', 'Sträck ut det andra benet och håll ett kontrollerat tempo.']),
];

/** Uppvärmning. Ingår inte i övningsbiblioteket eller i passets tid. */
export const WARMUP: Exercise[] = [
  ex('marsch', 'Marsch på stället', 'Puls', 'kondition', 1.2, ['Lyft knäna lugnt.', 'Sväng med armarna.']),
  ex('armcirklar', 'Armcirklar', 'Överkropp', 'overkropp', 1.6, ['Håll armarna raka.', 'Gör stora cirklar.']),
  ex('balvridning', 'Bålvridningar', 'Bål', 'bal', 2.4, ['Vrid från bålen.', 'Håll höften stilla.']),
  ex('lugna-knaboj', 'Lugna knäböj', 'Ben', 'ben', 3.6, ['Gå ned så djupt som känns bra.', 'Håll hälarna i golvet.']),
];

EXERCISES.find((e) => e.id === 'sidoplanka')!.sides = true;

/** Lugna rörelser för återhämtning och nedvarvning. Räknas inte som egna övningar. */
export const CALM: Exercise[] = [
  ex('framatfallning', 'Framåtfällning', 'Ben', 'ben', 8,
    ['Fäll från höften med lätt böjda knän och låt armarna hänga.', 'Andas lugnt och res dig långsamt.']),
  ex('hund', 'Nedåtgående hund', 'Överkropp', 'helkropp', 8,
    ['Börja i planka och pressa höften uppåt och bakåt.', 'Sänk hälarna mot golvet så långt det känns bra.']),
  { ...ex('hoftbojare', 'Höftböjarstretch', 'Ben', 'ben', 6,
    ['Ha bakre knät i golvet och skjut höften lugnt framåt.', 'Håll överkroppen upprätt och byt sida vid signalen.']), sides: true },
  ex('barnets', 'Barnets position', 'Bål', 'rygg', 8,
    ['Gunga bakåt från händer och knän tills du sitter mot hälarna.', 'Sträck armarna framåt och slappna av i ryggen.']),
  ex('knavridning', 'Liggande knävridning', 'Bål', 'bal', 4,
    ['Ligg på rygg med böjda knän och armarna ut åt sidorna.', 'Sänk knäna från sida till sida och håll axlarna i golvet.']),
];

/** Id för den lättare varianten av en övning. */
export const easierId = (id: string): string => `latt-${id}`;

const easy = (id: string, name: string, tempo: number, tips: [string, string]): Exercise => {
  const normal = EXERCISES.find((e) => e.id === id)!;
  return { ...normal, id: easierId(id), name, tempo, tips };
};

/** Lättare och skonsammare varianter, alla utan hopp. De räknas inte som egna övningar. */
export const EASIER: Exercise[] = [
  easy('krysshopp', 'Sidosteg med armlyft', 1.5, ['Kliv ut med en fot i taget.', 'För armarna upp i samma takt.']),
  easy('hoga-knan', 'Marsch på stället', 1.2, ['Lyft knäna så högt som känns bra.', 'Håll överkroppen upprätt och sväng med armarna.']),
  easy('bergsklattrare', 'Långsamma bergsklättrare', 2, ['Dra in ett knä i taget och sätt ned foten.', 'Håll höften stilla.']),
  easy('plankhopp', 'Plankkliv', 2, ['Kliv ut med en fot i taget från planka.', 'Håll höften stilla och spänn magen.']),
  easy('bjorngang', 'Diagonallyft', 3.4, ['Stå på händer och knän.', 'Sträck ut motsatt arm och ben och byt sida lugnt.']),
  easy('halva-burpees', 'Halva burpees med kliv', 3.6, ['Kliv bak med en fot i taget till planka.', 'Kliv in igen, sträck dig upp på tå och klappa över huvudet.']),
  easy('hela-burpees', 'Burpees med kliv', 3.8, ['Kliv bak och in med en fot i taget.', 'Sträck dig upp på tå och klappa över huvudet i stället för att hoppa.']),
  easy('knaboj', 'Halvdjupa knäböj', 2.3, ['Gå ned halvvägs och res dig igen.', 'Håll hälarna i golvet.']),
  easy('knabojshopp', 'Knäböj utan hopp', 2.3, ['Gå ned som i ett vanligt knäböj.', 'Res dig upp på hela foten, utan hopp.']),
  easy('sumoknaboj', 'Halvdjupa sumoknäböj', 2.4, ['Stå brett och gå ned halvvägs.', 'Pressa knäna utåt.']),
  easy('utfall-framat', 'Korta utfall framåt', 2.4, ['Ta ett kort steg, sänk dig halvvägs och byt ben varje gång.', 'Håll gärna i en vägg eller stol.']),
  easy('bakatutfall', 'Korta bakåtutfall', 2.4, ['Kliv bak en kort bit, sänk dig halvvägs och byt ben varje gång.', 'Håll gärna i en vägg eller stol.']),
  easy('utfallshopp', 'Bakåtutfall utan hopp', 2.4, ['Kliv bak i utfall och res dig igen.', 'Byt ben efter varje repetition.']),
  easy('hoftlyft', 'Halva höftlyft', 2.3, ['Lyft höften halvvägs.', 'Spänn sätet och sänk lugnt.']),
  easy('armhavningar', 'Armhävningar på knä', 2.5, ['Ha knäna i golvet och kroppen rak från knä till axel.', 'Sänk bröstet mot golvet så långt du orkar.']),
  easy('rygglyft', 'Rygglyft med benen i golvet', 2.6, ['Lyft bara överkroppen och ha armarna längs sidorna.', 'Håll blicken i golvet.']),
  easy('tricepsdips', 'Tricepsdips med böjda knän', 2.5, ['Ha fötterna nära och hela foten i golvet.', 'Hjälp till med benen när du pressar upp.']),
  easy('axelklapp', 'Axelklapp på knä', 1.7, ['Ha knäna i golvet och händerna under axlarna.', 'Klappa på motsatt axel utan att vrida höften.']),
  easy('planka', 'Planka på knä', 4, ['Ha knäna i golvet och armbågarna under axlarna.', 'Håll en rak linje från knä till axel.']),
  easy('sidoplanka', 'Sidoplanka på knä', 4, ['Stöd på underarmen och det undre knät.', 'Håll höften lyft och byt sida efter halva intervallet.']),
  easy('situps', 'Crunches', 2, ['Lyft bara skulderbladen från golvet.', 'Håll ländryggen kvar i golvet.']),
  easy('benlyft', 'Benlyft med böjda knän', 2.8, ['Håll knäna böjda hela tiden.', 'Sänk fötterna bara så långt att ländryggen ligger kvar.']),
  easy('cykelcrunches', 'Tåtapp', 1.4, ['Ligg på rygg med böjda knän och benen lyfta.', 'Sänk en fot i taget till golvet.']),
];

/** Övningen att visa: den lättare varianten om den är vald. */
export const chosen = (id: string, easier: string[]): string => (easier.includes(id) ? easierId(id) : id);

export const BY_ID: Record<string, Exercise> = Object.fromEntries([...EXERCISES, ...WARMUP, ...CALM, ...EASIER].map((e) => [e.id, e]));
