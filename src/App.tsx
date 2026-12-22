import { useCallback, useEffect, useState } from 'react';
import { useGame } from './engine/store';
import { AchievementsModal } from './components/AchievementsModal';
import { BottomNav, TabId } from './components/BottomNav';
import { DialogueModal } from './components/DialogueModal';
import { EmpireTab } from './components/EmpireTab';
import { ManagersTab } from './components/ManagersTab';
import { OfflineModal } from './components/OfflineModal';
import { PrestigeTab } from './components/PrestigeTab';
import { SettingsModal } from './components/SettingsModal';
import { StoryTab } from './components/StoryTab';
import { ToastBanner } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { UpgradesTab } from './components/UpgradesTab';

export function App() {
  const game = useGame();
  const [tab, setTab] = useState<TabId>('empire');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [replay, setReplay] = useState<number | null>(null);

  useEffect(() => {
    game.start();
    const saveNow = () => game.save();
    const onVis = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      game.stop();
      window.removeEventListener('beforeunload', saveNow);
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [game]);

  const changeTab = useCallback(
    (t: TabId) => {
      setTab(t);
      game.sfx('click');
      window.scrollTo({ top: 0 });
    },
    [game]
  );

  const openStory = useCallback(() => changeTab('story'), [changeTab]);
  const openPrestige = useCallback(() => changeTab('prestige'), [changeTab]);

  const toggleAchievements = useCallback(
    (open: boolean) => {
      setAchievementsOpen(open);
      game.sfx('click');
    },
    [game]
  );
  const openAchievements = useCallback(() => toggleAchievements(true), [toggleAchievements]);
  const closeAchievements = useCallback(() => toggleAchievements(false), [toggleAchievements]);

  const s = game.state;
  const claimable = game.claimable();
  const badges = {
    managers: game.affordableManagers(),
    upgrades: game.affordableUpgrades(),
    prestige: claimable > 0 && claimable >= Math.max(1, s.angels) ? '!' : '',
    story: Math.max(0, s.chapters.length - s.storyTabSeen),
  };

  // Modal priority: offline report → story dialogue → replay.
  const pending = game.offline ? null : game.pendingDialogue();
  const dialogueId = pending ?? replay;

  return (
    <div className={`app ${s.settings.crt ? 'crt-on' : ''}`}>
      <TopBar
        game={game}
        onSettings={() => setSettingsOpen(true)}
        onGoPrestige={openPrestige}
        onAchievements={openAchievements}
      />
      <main className="content">
        {tab === 'empire' && <EmpireTab game={game} onOpenStory={openStory} />}
        {tab === 'managers' && <ManagersTab game={game} />}
        {tab === 'upgrades' && <UpgradesTab game={game} />}
        {tab === 'prestige' && <PrestigeTab game={game} />}
        {tab === 'story' && <StoryTab game={game} onReplay={setReplay} />}
      </main>
      <BottomNav tab={tab} onChange={changeTab} badges={badges} />
      <ToastBanner game={game} />

      {achievementsOpen && <AchievementsModal game={game} onClose={closeAchievements} />}

      {game.offline && <OfflineModal game={game} report={game.offline} onClose={() => game.dismissOffline()} />}
      {!game.offline && dialogueId !== null && (
        <DialogueModal
          key={dialogueId}
          game={game}
          chapterId={dialogueId}
          onClose={() => {
            if (pending !== null) game.markChapterSeen(pending);
            else setReplay(null);
          }}
        />
      )}
      {settingsOpen && <SettingsModal game={game} onClose={() => setSettingsOpen(false)} />}
      {s.settings.crt && <div className="crt-overlay" aria-hidden />}
    </div>
  );
}
