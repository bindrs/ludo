import React, { useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Play,
  Shield,
  SlidersHorizontal,
  Swords,
  Users,
} from 'lucide-react';
import { ASSET_ALLOW_LIST, EXCLUDED_ASSET_PACKS } from '../assets/assetManifest';
import type { GameMode } from '../types/game';

interface MainMenuViewProps {
  currentMode: GameMode;
  playerCount: 2 | 3 | 4;
  onQuickPlay: (mode: GameMode) => void;
  onOpenSetup: () => void;
  onOpenBoard: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
}

export const MainMenuView: React.FC<MainMenuViewProps> = ({
  currentMode,
  playerCount,
  onQuickPlay,
  onOpenSetup,
  onOpenBoard,
  onOpenGallery,
  onOpenSettings,
}) => {
  const [activeInfoTab, setActiveInfoTab] = useState<'rules' | 'credits'>('rules');

  return (
    <div className="min-h-[calc(100vh-57px)] bg-[#0d1117] px-4 py-8 md:px-8 lg:py-12">
      <div className="mx-auto max-w-[1200px] space-y-10">
        {/* Primary Split: Hero Title & Mode Launch */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-white/10 bg-[#11161f] p-6 md:p-8 space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Four-Player Tabletop</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">2–4 Seats</span>
                <span aria-hidden="true">·</span>
                <span>Local Pass &amp; Play or AI</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-100 text-balance leading-[1.12]">
                Ludo: King’s Territory
              </h1>

              <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
                Roll the royal die, march your four pieces around the 52-tile kingdom circuit,
                claim safe star bastions, and guide every piece up your home lane into the central
                King’s Territory. Play pure traditional Ludo or enable Hero Powers for tactical turns.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onQuickPlay('classic')}
                  className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Play className="h-4 w-4" />
                  <span>Play Classic Ludo</span>
                </button>

                <button
                  onClick={() => onQuickPlay('hero_powers')}
                  className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Swords className="h-4 w-4" />
                  <span>Play Hero Powers</span>
                </button>

                <button
                  onClick={onOpenSetup}
                  className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Users className="h-4 w-4" />
                  <span>Match Setup ({playerCount}P)</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-400">
                <button
                  onClick={onOpenBoard}
                  className="flex items-center gap-1.5 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <Compass className="h-3.5 w-3.5 text-amber-400" />
                  <span>Inspect 3D Board</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  onClick={onOpenSettings}
                  className="flex items-center gap-1.5 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                  <span>Audio &amp; Quality Settings</span>
                </button>
                <span aria-hidden="true">·</span>
                <button
                  onClick={onOpenGallery}
                  className="hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  Inspect Approved 3D Assets
                </button>
              </div>
            </div>
          </div>

          {/* Right: Mode Summary & Territory Overview */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/10 bg-[#11161f] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-xs text-slate-400">Current Configuration</div>
                <h2 className="font-display text-lg font-bold text-slate-100 mt-0.5">
                  {currentMode === 'hero_powers' ? 'Hero Powers Mode' : 'Classic Ludo Mode'}
                </h2>
              </div>
              <Crown className="h-6 w-6 text-amber-400 shrink-0" />
            </div>

            <div className="space-y-4 text-sm text-slate-300">
              <div className="flex items-start gap-3">
                <Shield className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-100">Traditional 4-Territory Board</div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Red, Blue, Green, and Yellow corners around a 52-tile track, 8 safe squares,
                    4 home lanes, and the central finishing citadel.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Swords className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-100">Optional Hero Powers</div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Classic mode disables special abilities for traditional play. Hero Powers mode
                    gives each of the 6 KayKit adventurers 2 tactical charges.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Users className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-slate-100">Local Pass &amp; Play + Bots</div>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Configure 2 to 4 human or AI players, customize names, banners, and switch
                    between 3D hero miniatures or classic sculpted pawns.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-3 flex items-center justify-between text-xs text-slate-400 font-mono-tabular">
              <span>Approved Runtime Assets: {ASSET_ALLOW_LIST.length}</span>
              <span>Active Seats: {playerCount}</span>
            </div>
          </div>
        </section>

        {/* How to Play & Asset Notices Section */}
        <section className="rounded-xl border border-white/10 bg-[#11161f] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-slate-100">
                Guide &amp; Asset Attribution
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d1117] p-1">
              <button
                onClick={() => setActiveInfoTab('rules')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  activeInfoTab === 'rules'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                How to Play
              </button>
              <button
                onClick={() => setActiveInfoTab('credits')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  activeInfoTab === 'credits'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Credits &amp; Assets
              </button>
            </div>
          </div>

          {activeInfoTab === 'rules' ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3 text-xs leading-relaxed text-slate-300">
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-100">1. Deploy &amp; Roll</div>
                <p className="text-slate-400">
                  Roll a 6 to move a piece out of your home yard onto your starting square. Rolling
                  a 6, capturing a rival, or finishing a piece grants a bonus roll. Three 6s in a
                  row forfeits the turn.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-100">2. Captures, Traps &amp; Safe Stars</div>
                <p className="text-slate-400">
                  Landing on an exposed rival token sends it back to its yard, while Spike Pits,
                  Iron Snares, Shadow Mires, and Ember Mines along the track knock back or stun
                  unshielded heroes. Starting and Star tiles remain safe sanctuaries.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-slate-100">3. Exact Finish &amp; Victory</div>
                <p className="text-slate-400">
                  Circle the 52-tile track, turn into your 5-tile colored home lane, and reach the
                  central King’s Territory by exact die count. The first player to bring all 4 pieces
                  home wins.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 text-xs leading-relaxed text-slate-300">
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-100">
                  Approved KayKit 3D Packs
                </div>
                <p className="text-slate-400">
                  3D characters, shared Rig_Medium animations, and weapons use approved GLB/GLTF
                  files from <span className="text-slate-200 font-medium">KayKit Adventurers 2.0 FREE</span>.
                  Perimeter castles and landscape landmarks use approved assets from{' '}
                  <span className="text-slate-200 font-medium">KayKit Medieval Hexagon Pack 1.0 FREE</span>.
                </p>
                <div className="font-mono-tabular text-slate-400">
                  Allow-listed files: {ASSET_ALLOW_LIST.length} · Board geometry &amp; Web Audio SFX: procedural
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-100">Excluded Assets</div>
                <ul className="space-y-1.5 text-slate-400">
                  {EXCLUDED_ASSET_PACKS.map((ex) => (
                    <li key={ex.name}>
                      <span className="text-slate-200 font-medium">{ex.name}:</span> {ex.reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
