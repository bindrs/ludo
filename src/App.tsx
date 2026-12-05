import React, { useEffect, useState } from 'react';
import { AssetGalleryView } from './components/AssetGalleryView';
import { BattleArenaView } from './components/BattleArenaView';
import { CharacterSelectView } from './components/CharacterSelectView';
import { MainMenuView } from './components/MainMenuView';
import { SettingsModal } from './components/SettingsModal';
import { TestReportView } from './components/TestReportView';
import { LudoBoard } from './components/board/LudoBoard';
import {
  DEFAULT_RULES_CONFIG,
  createDefaultUserSettings,
} from './engine/rulesConfig';
import { soundEffects } from './three/soundEffects';
import type {
  GameMode,
  LudoRulesConfig,
  PlayerSlotConfig,
  UserSettings,
} from './types/game';

type AppTab = 'menu' | 'board' | 'gallery' | 'select' | 'arena' | 'tests';

const DEFAULT_PLAYERS: PlayerSlotConfig[] = [
  { slotIndex: 0, name: 'Player 1', isAI: false, characterId: 'knight', colorId: 'crimson' },
  { slotIndex: 1, name: 'Bot 2', isAI: true, characterId: 'mage', colorId: 'cobalt' },
  { slotIndex: 2, name: 'Bot 3', isAI: true, characterId: 'ranger', colorId: 'emerald' },
  { slotIndex: 3, name: 'Bot 4', isAI: true, characterId: 'barbarian', colorId: 'amber' },
];

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('menu');
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [players, setPlayers] = useState<PlayerSlotConfig[]>(DEFAULT_PLAYERS);
  const [rulesConfig, setRulesConfig] = useState<LudoRulesConfig>(DEFAULT_RULES_CONFIG);
  const [userSettings, setUserSettings] = useState<UserSettings>(() =>
    createDefaultUserSettings()
  );
  const [menuSettingsOpen, setMenuSettingsOpen] = useState<boolean>(false);
  const [matchKey, setMatchKey] = useState<number>(1);

  useEffect(() => {
    soundEffects.setMuted(userSettings.soundMuted);
    soundEffects.setVolume(userSettings.soundVolume);
  }, [userSettings.soundMuted, userSettings.soundVolume]);

  const startNewMatch = (overrideMode?: GameMode) => {
    if (overrideMode) {
      setRulesConfig((prev) => ({ ...prev, mode: overrideMode }));
    }
    setMatchKey((k) => k + 1);
    setActiveTab('arena');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0d1117] text-[#e6edf3]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="flex items-center justify-between gap-4 md:gap-8 border-b border-white/10 bg-[#0d1117] px-4 md:px-6 py-3 shrink-0 z-30">
        <button
          onClick={() => setActiveTab('menu')}
          className="font-display text-base md:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          Ludo: King’s Territory
        </button>

        <nav className="flex items-center gap-4 md:gap-6 text-xs md:text-sm font-medium text-slate-400 overflow-x-auto">
          <button
            onClick={() => setActiveTab('menu')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'menu' ? 'text-amber-400' : 'hover:text-slate-100'
            }`}
          >
            Main Menu
          </button>
          <button
            onClick={() => setActiveTab('board')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'board' ? 'text-amber-400' : 'hover:text-slate-100'
            }`}
          >
            3D Board
          </button>
          <button
            onClick={() => setActiveTab('select')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'select' ? 'text-amber-400' : 'hover:text-slate-100'
            }`}
          >
            Match Setup
          </button>
          <button
            onClick={() => setActiveTab('gallery')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'gallery' ? 'text-amber-400' : 'hover:text-slate-100'
            }`}
          >
            Assets
          </button>
          <button
            onClick={() => setActiveTab('tests')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'tests' ? 'text-amber-400' : 'hover:text-slate-100'
            }`}
          >
            Test Report
          </button>
        </nav>

        <div className="shrink-0">
          <button
            onClick={() => startNewMatch()}
            className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Play Match
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'menu' && (
          <MainMenuView
            currentMode={rulesConfig.mode}
            playerCount={playerCount}
            onQuickPlay={(mode) => startNewMatch(mode)}
            onOpenSetup={() => setActiveTab('select')}
            onOpenBoard={() => setActiveTab('board')}
            onOpenGallery={() => setActiveTab('gallery')}
            onOpenSettings={() => setMenuSettingsOpen(true)}
          />
        )}
        {activeTab === 'board' && (
          <LudoBoard onOpenArena={() => startNewMatch()} />
        )}
        {activeTab === 'gallery' && (
          <AssetGalleryView onProceedToSelect={() => setActiveTab('select')} />
        )}
        {activeTab === 'select' && (
          <CharacterSelectView
            playerCount={playerCount}
            onChangePlayerCount={setPlayerCount}
            players={players}
            onChangePlayers={setPlayers}
            rulesConfig={rulesConfig}
            onChangeRulesConfig={setRulesConfig}
            onStartMatch={() => startNewMatch()}
          />
        )}
        {activeTab === 'arena' && (
          <BattleArenaView
            key={`${matchKey}_${rulesConfig.mode}_${rulesConfig.tokenPresentation}_${rulesConfig.trapsEnabled}`}
            playerCount={playerCount}
            playerSlots={players}
            rulesConfig={rulesConfig}
            userSettings={userSettings}
            onChangeSettings={setUserSettings}
            onExitToSelect={() => setActiveTab('select')}
            onExitToMenu={() => setActiveTab('menu')}
          />
        )}
        {activeTab === 'tests' && <TestReportView />}
      </main>

      <SettingsModal
        open={menuSettingsOpen}
        onClose={() => setMenuSettingsOpen(false)}
        settings={userSettings}
        onChangeSettings={setUserSettings}
      />
    </div>
  );
}

export default App;
