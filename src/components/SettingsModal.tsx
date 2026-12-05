import React from 'react';
import { RotateCcw, SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import type { UserSettings } from '../types/game';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: UserSettings;
  onChangeSettings: (next: UserSettings) => void;
  onResetCamera?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onChangeSettings,
  onResetCamera,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#11161f] p-5 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-amber-400" />
            <h2 id="settings-modal-title" className="font-display text-lg font-bold text-slate-100">
              Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sound On/Off */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-slate-100">Sound Effects</div>
              <div className="text-xs text-slate-400">Dice, movement steps, captures, and abilities</div>
            </div>
            <button
              onClick={() => onChangeSettings({ ...settings, soundMuted: !settings.soundMuted })}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                settings.soundMuted
                  ? 'border-white/15 bg-white/5 text-slate-300'
                  : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
              }`}
            >
              {settings.soundMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{settings.soundMuted ? 'Muted' : 'Enabled'}</span>
            </button>
          </div>

          {/* Volume Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="audio-volume-slider" className="text-slate-300 font-medium">
                Audio Volume
              </label>
              <span className="font-mono-tabular text-slate-400">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              id="audio-volume-slider"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.soundVolume * 100)}
              disabled={settings.soundMuted}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  soundVolume: Number(e.target.value) / 100,
                })
              }
              className="w-full accent-amber-500 cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>

        {/* Graphics Quality */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div>
            <div className="text-sm font-medium text-slate-100">Graphics Quality</div>
            <div className="text-xs text-slate-400">Adjusts shadows, castles, walls, torches, and sky detail</div>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d1117] p-1">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onChangeSettings({ ...settings, graphicsQuality: q })}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  settings.graphicsQuality === q
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {q === 'high' ? 'High' : q === 'medium' ? 'Medium' : 'Low'}
              </button>
            ))}
          </div>
        </div>

        {/* Reduced Motion */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div>
            <div className="text-sm font-medium text-slate-100">Reduced Motion</div>
            <div className="text-xs text-slate-400">Minimizes dice tumble, screen shake, and swoops</div>
          </div>
          <button
            onClick={() => onChangeSettings({ ...settings, reducedMotion: !settings.reducedMotion })}
            role="switch"
            aria-checked={settings.reducedMotion}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              settings.reducedMotion
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
          >
            {settings.reducedMotion ? 'On' : 'Off'}
          </button>
        </div>

        {/* Camera Reset (when in 3D arena) */}
        {onResetCamera && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div>
              <div className="text-sm font-medium text-slate-100">Camera Framing</div>
              <div className="text-xs text-slate-400">Restore default three-quarter board perspective</div>
            </div>
            <button
              onClick={() => {
                onResetCamera();
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Camera</span>
            </button>
          </div>
        )}

        <div className="flex justify-end border-t border-white/10 pt-3">
          <button
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
