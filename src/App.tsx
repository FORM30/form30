import { useEffect, useRef, useState } from 'react';
import type { AppData, TabId, TestRef } from './types';
import type { Nav } from './nav';
import { actions, useAppData, getData, restoreCount } from './state/store';
import { earnedMedals, isPointMedal } from './data/medals';
import { computeStats, locate, timeline, waitingTest } from './logic/stats';
import { testDate } from './logic/fitness';
import { NewMedals, NewPointMedal } from './components/Medals';
import { finishedSeasons } from './logic/diploma';
import { DiplomaSheet } from './components/DiplomaSheet';
import { CheerDialog } from './components/CheerDialog';
import { computeSeason, dayNumber, isOpen } from './logic/scoring';
import { beforeGroupStart, getExtraWorkout, getWorkout, GROUP_START, PROGRAM_DAYS } from './logic/program';
import { addDays, diffDays, isoWeek, todayKey } from './logic/date';
import { stepWins } from './logic/steps';
import { teamWeek } from './logic/team';
import { groupLine } from './logic/today';
import { TEAM_GOALS } from './data/teamGoals';
import { buildRow, startSync, useSync } from './sync/sync';
import { lacksFullName, startAccount } from './sync/account';
import { newDay } from './sync/round';
import { isUnread, listFeedback } from './sync/feedback';
import { connected } from './sync/supabase';
import { startBackButton, topDialog } from './utils/backButton';
import { onOpenFeedback, wantsFeedback } from './utils/notice';
import { launch } from './utils/launch';
import { asksInstall, insideApp, isInstalled } from './utils/platform';
import { rememberTab, takeTab } from './utils/updates';
import { needsAccount, startViewing, stopViewing, useViewing } from './utils/viewing';
import { exampleData } from './data/example';
import { askedHere, markAsked, pushSupport, savePush, usePermission } from './utils/push';
import { readFinished, readRunning } from './utils/drafts';
import { setBadge } from './utils/badge';
import { InstallPage } from './components/Install';
import { Welcome } from './components/Welcome';
import { OpenOutside } from './components/OpenOutside';
import { Moved } from './components/Moved';
import { hasMoved, OLD_ADDRESS } from './config/address';
import { loginOnly } from './config/invitation';
import { FullNameDialog } from './components/FullNameDialog';
import { ReminderDialog } from './components/ReminderDialog';
import { WeekReport, weekToReport } from './components/WeekReport';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { ExerciseLibrary } from './components/ExerciseLibrary';
import { PassSheet } from './components/PassSheet';
import { TrainingSheet } from './components/TrainingSheet';
import { FitnessTest, isFilledIn } from './components/FitnessTest';
import { WorkoutPlayer, type Session } from './components/WorkoutPlayer';
import { Overlays, showMessage, useInfoOpen, useSaving } from './components/overlays';
import { AccountQuestion, HiddenList, ViewingBar } from './components/Viewing';
import { TrainTab } from './tabs/TrainTab';
import { ScheduleTab } from './tabs/ScheduleTab';
import { ParticipantsTab } from './tabs/ParticipantsTab';
import { ProgressTab } from './tabs/ProgressTab';
import { ProfileTab } from './tabs/ProfileTab';

type OpenTest = TestRef & { late: number; date?: string; start?: 'uppvarmning' | 'direkt' };
/** Testet på en viss dag. date är dagen vars pass det ersätter, om det inte är testets egen dag. */
function testOn(data: AppData, test: TestRef, date: string, today: string, start: OpenTest['start']): OpenTest {
  const own = testDate(data, test);
  return { ...test, late: Math.max(0, diffDays(own, today)), date: date === own ? undefined : date, start };
}

/** Dagens datum, uppdaterat vid midnatt och när appen öppnas igen. */
function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refresh = () => {
      // Bara när appen syns, så att rutan om nystarten inte visas i en sida som är på väg att stängas.
      if (document.visibilityState === 'hidden') return;
      // Efter dag 30 fortsätter nästa omgång av sig själv, och på gruppens dag 1 nollställs provperioden.
      newDay();
      setToday(todayKey());
    };
    const id = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}

/** Oläst feedback, hämtad när appen öppnas. Alltid 0 för andra än den som ansvarar för gruppen. */
function useUnread(account: boolean) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const load = () => {
      if (document.visibilityState === 'visible') void listFeedback().then((list) => setUnread(list.filter(isUnread).length), () => {});
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => document.removeEventListener('visibilitychange', load);
  }, [account]);
  return [unread, setUnread] as const;
}

/** Så länge är det lugnt för den som väljer att stanna i den gamla appen. Sedan visas sidan nästa gång appen öppnas. */
const STAY = 30 * 60_000;
/** Appen är öppnad från den gamla adressen och den nya fungerar. null tills svaret har kommit. */
function useMoved() {
  const [moved, setMoved] = useState<boolean | null>(OLD_ADDRESS ? null : false);
  const quietUntil = useRef(0);
  useEffect(() => {
    if (!OLD_ADDRESS) return;
    const check = () => {
      if (document.visibilityState === 'hidden' || Date.now() < quietUntil.current) return;
      void hasMoved().then((yes) => { if (Date.now() >= quietUntil.current) setMoved(yes); });
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  const stay = () => {
    quietUntil.current = Date.now() + STAY;
    setMoved(false);
  };
  return [moved, stay] as const;
}

export function App() {
  const data = useAppData();
  const today = useToday();
  const season = computeSeason(data, today);
  /** Öppnad från en notis om ny feedback. */
  const [inbox, setInbox] = useState(wantsFeedback);
  const [tab, showTab] = useState<TabId>(() => (inbox ? 'profil' : launch === 'topplista' ? 'deltagare' : (takeTab() as TabId | null) ?? 'trana'));
  /** Flikarna man kom från, varje flik högst en gång. */
  const trail = useRef<TabId[]>([]);
  const [unread, setUnread] = useUnread(!!data.account);
  const [session, setSession] = useState<Session | null>(() => readFinished<Session>() ?? readRunning<Session>()?.session ?? null);
  /** Ett ifyllt men osparat fystest öppnas igen, så att det inte går förlorat. */
  const [test, setTest] = useState<OpenTest | null>(() => {
    const waiting = data.seenWelcome && !session ? waitingTest(data, today) : undefined;
    return waiting?.test && isFilledIn(waiting.test) ? testOn(data, waiting.test, waiting.date, today, 'direkt') : null;
  });
  const [library, setLibrary] = useState(false);
  const [training, setTraining] = useState(false);
  /** Översikten: ett datum eller Extra pass. Genvägen Dagens pass öppnar den direkt, om passet inte redan är gjort. */
  const [overview, setOverview] = useState<string | null>(() => {
    const day = season.days[Math.max(season.today, 1) - 1];
    return launch === 'pass' && data.seenWelcome && !session && !day?.done ? day?.date ?? null : null;
  });
  const [diploma, setDiploma] = useState<number | null>(null);
  /** Öppnad inne i en annan app, till exempel Messenger. */
  const [outside, setOutside] = useState(!!insideApp);
  /** Första sidan på en telefon där appen inte är öppnad från hemskärmen. Ett öppet pass går före. */
  const [installing, setInstalling] = useState(() => !session && asksInstall());
  const [moved, stayHere] = useMoved();
  const welcome = !data.seenWelcome || (connected && !data.account);
  /** Konton från tiden innan för- och efternamn fylldes i. null: databasen har inte svarat än. På den gamla adressen väntar frågan tills man har bytt. */
  const nameless = connected && !OLD_ADDRESS && !welcome && !data.fullName;
  const [lacksName, setLacksName] = useState<boolean | null>(null);
  useEffect(() => { if (nameless) void lacksFullName().then(setLacksName); }, [nameless]);
  /** Tittar runt utan konto. */
  const { on, asking } = useViewing();
  const viewing = on && welcome && !loginOnly;
  /** Formuläret som öppnas direkt i välkomstguiden för den som kommer från visningsläget. */
  const [form, setForm] = useState<'konto' | 'loggain'>();
  const sync = useSync();
  const saving = useSaving();
  const infoOpen = useInfoOpen();
  const main = useRef<HTMLElement>(null);
  /** Notiserna är valda i appen men telefonen har glömt tillståndet. */
  const permission = usePermission();
  const lostPush = permission === 'default' && data.push.on;

  useEffect(() => {
    // Kontots uppgifter hämtas först, så att topplistan inte får gamla värden.
    void startAccount().then(startSync);
    if (launch === 'steg') document.getElementById('steps')?.focus();
  }, []);
  // Telefonen kan ha bytt eller tappat sin prenumeration sedan sist, till exempel om notiserna har varit blockerade.
  // Den gamla appen väntar tills man har valt att stanna där. Annars kommer notiserna dubbelt för den som har bytt.
  useEffect(() => {
    if (moved === false && getData().push.on) void savePush(pushSupport() === 'redo' && permission === 'granted');
  }, [permission, moved]);
  const now = season.days[season.today - 1];
  /** Hör ihop med den dagliga påminnelsen. Den gamla appen visar ingen etta för den som har bytt. */
  const waiting = isInstalled() && moved === false && !welcome && data.push.on && data.push.reminder && !!now && !now.done && !now.sick && !now.before;
  useEffect(() => setBadge(waiting), [waiting]);
  // Den som själv har slagit på eller av notiserna får inte frågan.
  useEffect(() => { if (data.push.on) markAsked(); }, [data.push.on]);

  const setTab = (next: TabId) => {
    if (next !== tab) trail.current = [...trail.current.filter((t) => t !== next && t !== tab), tab];
    showTab(next);
  };
  /** Tillbakaknappen på Android: stänger den översta rutan, annars föregående flik. Träna är alltid sist. */
  const goBack = () => {
    const dialog = topDialog();
    const button = dialog?.querySelector<HTMLElement>('[data-back]');
    if (button) button.click();
    else if (dialog?.dataset.stay) showMessage(dialog.dataset.stay);
    else if (!dialog && (trail.current.length > 0 || tab !== 'trana')) showTab(trail.current.pop() ?? 'trana');
    else if (!dialog && viewing) stopViewing();
    else return false;
    return true;
  };
  const back = useRef(goBack);
  back.current = goBack;
  /** På installationssidan och inne i Messenger finns inget att backa i. Där går tillbaka direkt till föregående sida. */
  const leaves = useRef(false);
  leaves.current = (outside || installing) && !viewing;
  useEffect(() => startBackButton(() => back.current(), () => showMessage(`Tryck en gång till för att ${isInstalled() ? 'stänga appen' : 'lämna sidan'}.`), () => leaves.current), []);
  useEffect(() => onOpenFeedback(() => {
    showTab('profil');
    setInbox(true);
  }), []);

  useEffect(() => {
    document.documentElement.dataset.appearance = data.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', data.theme === 'morkt' ? '#0e0e10' : '#f5f4f1');
  }, [data.theme]);

  useEffect(() => {
    main.current?.scrollTo(0, 0);
    rememberTab(tab);
  }, [tab]);

  /** Dagen och dess säsong. En dag i slutet av förra säsongen kan tas igen när en ny har börjat. */
  const place = (date: string) => {
    const at = locate(data, date);
    return { ...at, today: dayNumber(at.startDate, today), state: timeline(data, today).find((d) => d.date === date) };
  };
  const start = (kind: string) => {
    if (needsAccount()) return;
    const { mode, warmup } = getData();
    const extra = kind === 'extra';
    const date = extra ? today : kind;
    const at = place(date);
    const late = Math.max(0, at.today - at.day);
    const test = extra ? null : at.state?.test;
    setTraining(false);
    setOverview(null);
    if (test) {
      setTest(testOn(data, test, date, today, warmup ? 'uppvarmning' : 'direkt'));
      return;
    }
    const workout = (extra ? getExtraWorkout : getWorkout)(mode, at.day, at.season);
    // Ett pass som inte kan räknas på sin egen dag blir extra träning i stället.
    const target = !extra && at.state && !at.state.done && !at.state.locked && isOpen(at.state, at.today) ? 'day' : 'extra';
    setSession({ id: Date.now(), target, workout, mode, date, day: at.day, late });
  };
  const shown = overview && overview !== 'extra' ? place(overview) : null;

  const nav: Nav = {
    goTo: setTab,
    openTest: (test) => setTest({ ...test, late: 0 }),
    openExtra: () => setOverview('extra'),
    openLibrary: () => setLibrary(true),
    openTraining: () => setTraining(true),
    openPass: setOverview,
    openDiploma: setDiploma,
  };

  const look = () => {
    // Sidan kan ha legat öppen i flera dagar.
    actions.suggestStart();
    trail.current = [];
    showTab('trana');
    startViewing();
  };
  /** Tillbaka till första sidan: installationen, Safari eller Chrome, eller formuläret i appen. */
  const join = (existing = false) => {
    setLibrary(false);
    setTraining(false);
    setOverview(null);
    setForm(existing ? 'loggain' : 'konto');
    stopViewing();
  };
  // Kontot kan ha skapats i appen medan den här fliken var öppen.
  useEffect(() => { if (!welcome) stopViewing(); }, [welcome]);
  /** I exemplet under Utveckling leder allt som går att trycka på till frågan om konto. */
  const ask = () => void needsAccount();
  const example = viewing && tab === 'utveckling' ? exampleData(today) : null;
  const exampleSeason = example && computeSeason(example, today);

  const busy = welcome || outside || installing || moved !== false || saving || !!session || test !== null || training || overview !== null;
  const cheers = busy ? [] : sync.cheers.filter((c) => !data.seenCheers.includes(`${c.from}:${c.day}`));
  const report = busy || cheers.length > 0 ? null : weekToReport(data, today);
  const selfId = sync.selfId || data.deviceId;
  // Den här och förra veckans gemensamma mål, och veckorna med flest steg. Utmärkelserna delas ut var i appen man än är.
  useEffect(() => {
    // Utan konto hämtas inte de andras rader, och då finns inget att jämföra med.
    if (welcome || (sync.status !== 'synkad' && sync.status !== 'ejAnsluten')) return;
    const rows = [...sync.rows.filter((r) => r.id !== selfId && r.name), buildRow(data, selfId, today)];
    for (const day of [today, addDays(today, -7)]) {
      const week = teamWeek(rows, isoWeek(day).monday);
      if (week.reached === TEAM_GOALS.length && week.helpers.some((r) => r.id === selfId)) actions.addGoalWeek(week.id);
    }
    actions.addStepWins(stepWins(rows, selfId, today));
  }, [welcome, sync.status, sync.rows, data.extras, today]);
  const todays = (exampleSeason ?? season).days[(exampleSeason ?? season).today - 1];
  /** Vilka som är klara i dag. Inte i visningsläget, där listan är dold. */
  const group = welcome ? null : groupLine(sync.rows.filter((r) => r.id !== selfId && r.name), !!todays?.done, season.today >= 1, today);
  const newMedals = busy ? [] : earnedMedals(computeStats(data, today)).filter((id) => !data.seenMedals.includes(id));
  const pointMedals = newMedals.filter(isPointMedal);
  /** Rutorna visas en i taget: hejarop, veckan, utmärkelser, diplom, namnet och sist frågan om påminnelse. */
  const quiet = !busy && !infoOpen && cheers.length === 0 && !report && newMedals.length === 0;
  // Ett nytt diplom öppnas av sig självt en gång. Saknas stegen för dag 30 väntar det till dagen efter, så att poängen stämmer.
  const lastDay = (s: number) => addDays(data.history.find((h) => h.season === s)?.startDate ?? data.startDate, PROGRAM_DAYS - 1);
  const complete = (s: number) => data.days[lastDay(s)]?.steps !== undefined || lastDay(s) < addDays(today, -1);
  // Är det sista fystestet inte gjort väntar diplomet på det.
  const due = waitingTest(data, today)?.test?.season;
  const newDiploma = quiet ? finishedSeasons(data, today).filter((s) => complete(s) && s !== due && !data.seenDiplomas.includes(s)).at(-1) : undefined;
  const shownDiploma = diploma ?? newDiploma;
  const closeDiploma = () => {
    finishedSeasons(data, today).filter((s) => complete(s) || s === shownDiploma).forEach(actions.markDiplomaSeen);
    setDiploma(null);
  };
  /** Direkt efter inloggningen i en nyinstallerad app, för telefonens tillstånd följer inte med kontot. I en webbläsare först efter ett pass. */
  const fresh = isInstalled() && !OLD_ADDRESS && !askedHere();
  const askFullName = quiet && shownDiploma === undefined && nameless && lacksName;
  const askReminder = quiet && shownDiploma === undefined && !(nameless && lacksName !== false) && pushSupport() === 'redo'
    && (lostPush || (!data.push.on && (fresh || (!data.seenReminder && season.passes > 0))));

  return (
    <div className="app-height fixed inset-x-0 top-0 flex flex-col overflow-hidden">
      <main ref={main} className="safe-top flex-1 overflow-y-auto overscroll-contain">
        <div className={`mx-auto flex min-h-full max-w-[460px] flex-col px-4 wide:max-w-[964px] ${viewing ? 'pb-[calc(env(safe-area-inset-bottom,0px)+154px)]' : 'pb-[calc(env(safe-area-inset-bottom,0px)+88px)]'}`}>
          <TopBar streak={(exampleSeason ?? season).streak} trial={beforeGroupStart() && data.startDate < GROUP_START} lit={!!todays?.done || !!todays?.sick}
            group={group} onGroup={() => setTab('deltagare')} />
          {tab === 'trana' && <TrainTab data={data} season={season} nav={nav} />}
          {tab === 'schema' && <ScheduleTab data={data} season={season} nav={nav} />}
          {tab === 'deltagare' && (viewing ? <HiddenList onJoin={() => join()} /> : <ParticipantsTab data={data} nav={nav} />)}
          {tab === 'utveckling' && (example && exampleSeason
            ? <ProgressTab example data={example} season={exampleSeason} nav={{ ...nav, goTo: ask, openTest: ask, openPass: ask, openTraining: ask, openDiploma: ask }} />
            : <ProgressTab data={data} season={season} nav={nav} />)}
          {tab === 'profil' && (
            <ProfileTab key={restoreCount()} data={data} viewing={viewing} onOpenLibrary={nav.openLibrary} unread={unread} onUnread={setUnread}
              inbox={inbox} onInboxOpened={() => setInbox(false)} />
          )}
        </div>
      </main>
      <BottomNav active={tab} dot={unread > 0 ? 'profil' : undefined} onChange={setTab} />
      {viewing && <ViewingBar onJoin={() => join()} />}

      {library && <ExerciseLibrary onClose={() => setLibrary(false)} />}
      {training && <TrainingSheet onClose={() => setTraining(false)} onOpenExtra={nav.openExtra} />}
      {overview && (
        <PassSheet key={overview} day={shown?.state} season={shown?.season ?? data.season} mode={data.mode} today={shown?.today ?? season.today}
          onStart={() => start(overview)} onTest={() => setOverview(waitingTest(data, today)?.date ?? null)} onClose={() => setOverview(null)} />
      )}
      {test && <FitnessTest day={test.day} season={test.season} late={test.late} date={test.date} start={test.start} onClose={() => setTest(null)} />}
      {session && (
        <WorkoutPlayer key={session.id} session={session} onClose={() => setSession(null)} />
      )}
      {shownDiploma !== undefined && <DiplomaSheet season={shownDiploma} onClose={closeDiploma} />}
      {cheers.length > 0 && (
        <CheerDialog names={[...new Set(cheers.map((c) => c.name))]} onClose={() => actions.markCheersSeen(cheers.map((c) => `${c.from}:${c.day}`))} />
      )}
      {/* Poängmedaljen visas först och för sig. */}
      {newMedals.length > 0 && cheers.length === 0 && !report && (pointMedals.length > 0
        ? <NewPointMedal ids={pointMedals} onClose={() => actions.markMedals(pointMedals)} />
        : <NewMedals ids={newMedals} onClose={() => actions.markMedals(newMedals)} />)}
      {report && (
        <WeekReport data={data} today={today} onClose={() => actions.markWeekSeen(report)}
          rows={[...sync.rows.filter((r) => r.id !== selfId && r.name), buildRow(data, selfId, today)]} />
      )}
      {askFullName && <FullNameDialog onClose={() => setLacksName(false)} />}
      {askReminder && <ReminderDialog again={lostPush} />}
      {welcome && !viewing && !outside && !installing && <Welcome first={form} onLook={loginOnly ? undefined : look} onClose={() => { setForm(undefined); setTab('trana'); }} />}
      {installing && !viewing && <InstallPage joining={form === 'konto'} onLook={welcome && !loginOnly ? look : undefined} onStay={() => setInstalling(false)} />}
      {outside && !viewing && <OpenOutside host={insideApp!} user={data.account?.user} onLook={welcome && !loginOnly ? look : undefined} onStay={() => setOutside(false)} />}
      {moved && !session && !test && <Moved account={data.account} onStay={stayHere} />}
      {viewing && asking && <AccountQuestion onJoin={join} />}
      <Overlays />
    </div>
  );
}
