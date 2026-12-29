import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Image as ImageIcon, Layers, RotateCcw } from 'lucide-react';
import {
  DEFAULT_MATERIAL_MAPS_CONFIG,
  MATERIAL_MAPS_PRESETS,
  MaterialMapsConfig,
  MaterialMapsPresetId,
  MaterialSurfaceOverride,
} from '../../../mmd/MaterialMapsConfig';
import { SliderRow } from '../SliderRow';
import prevAllMapsUrl from '../../../assets/images/prev_all_maps.webp';

export interface MaterialMapsPanelProps {
  config: MaterialMapsConfig;
  locked: boolean;
  onChange: (next: MaterialMapsConfig) => void;
}

const PRESET_BUTTONS: { id: Exclude<MaterialMapsPresetId, 'custom'>; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'crisp', label: 'Crisp' },
  { id: 'detail', label: 'Detail' },
];

const SURFACE_MODES: { id: MaterialSurfaceOverride; label: string }[] = [
  { id: 'auto', label: 'Auto Detect' },
  { id: 'fabric', label: 'All Fabric' },
  { id: 'leather', label: 'All Leather' },
];

export const MaterialMapsPanel: React.FC<MaterialMapsPanelProps> = React.memo(
  ({ config, locked, onChange }) => {
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [showPreview, setShowPreview] = useState(false);

    const def = DEFAULT_MATERIAL_MAPS_CONFIG;
    const patch = (partial: Partial<MaterialMapsConfig>) => {
      if (locked) return;
      onChange({
        ...config,
        ...partial,
        presetId: 'custom',
      });
    };

    const applyPreset = (id: Exclude<MaterialMapsPresetId, 'custom'>) => {
      if (locked) return;
      onChange({ ...MATERIAL_MAPS_PRESETS[id] });
    };

    return (
      <div className="space-y-2 bg-[#090b0f]/80 p-2 rounded-lg border border-white/25">
        {/* Header + Master Toggle + Reset */}
        <div className="flex items-center justify-between gap-1.5">
          <span className="metallic-title-plate text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
            <Layers className="w-3 h-3" /> Material Maps (Normal &amp; Bump)
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => {
                if (locked) return;
                onChange({ ...config, enabled: !config.enabled });
              }}
              className={`min-h-[22px] px-2 rounded text-[9px] font-bold border transition-colors ${
                config.enabled
                  ? 'border-white bg-zinc-800/90 neon-cyan'
                  : 'border-white/25 bg-[#0d1016] neon-ui opacity-70'
              }`}
            >
              {config.enabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => applyPreset('crisp')}
              title="Reset Material Maps defaults"
              className="min-h-[22px] px-1.5 rounded border border-white/30 bg-[#0d1016] neon-ui text-[9px] font-semibold flex items-center gap-0.5"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Reset
            </button>
          </div>
        </div>

        <p className="text-[9px] neon-ui opacity-75 leading-snug">
          Adds seamless Fabric, Leather, Hair Strand &amp; Skin micro-detail maps. Zero GPU cost when OFF.
        </p>

        {/* Quick Presets */}
        <div className="grid grid-cols-4 gap-1">
          {PRESET_BUTTONS.map((p) => {
            const active = config.presetId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                className={`min-h-[24px] px-1.5 rounded text-[9.5px] font-semibold border transition-colors ${
                  active
                    ? 'border-white bg-zinc-800/90 neon-cyan'
                    : 'border-white/25 bg-[#0d1016] neon-ui hover:border-white/55'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* BASIC CONTROLS */}
        <div className={`space-y-1.5 pt-1.5 border-t border-white/15 ${locked || !config.enabled ? 'opacity-60' : ''}`}>
          <div className="text-[9.5px] font-bold neon-cyan uppercase tracking-wider">
            Basic Controls
          </div>

          {/* Outfit Surface Mode (Visible directly in Basic so user can switch Auto / Fabric / Leather in 1 tap) */}
          <div className={`space-y-1 ${locked ? 'pointer-events-none' : ''}`}>
            <div className="text-[9px] neon-ui opacity-80">Outfit Surface (Baju / Leather)</div>
            <div className="grid grid-cols-3 gap-1">
              {SURFACE_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => patch({ surfaceMode: m.id })}
                  className={`min-h-[22px] px-1.5 rounded text-[9px] font-semibold border ${
                    config.surfaceMode === m.id
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-80'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none' : ''}`}>
            <SliderRow
              label="Global Strength"
              description="Master intensity multiplier for all material normal & bump maps."
              value={config.globalStrength}
              defaultValue={def.globalStrength}
              min={0}
              max={2.0}
              step={0.05}
              locked={locked}
              onChange={(v) => patch({ globalStrength: v, enabled: v > 0 ? true : config.enabled })}
            />
            <SliderRow
              label="Material Finish (Gloss ↔ PBR)"
              description="Balances glossy sheen vs real PBR roughness contrast (pebble domes shiny, crevices matte)."
              value={config.surfaceMatte}
              defaultValue={def.surfaceMatte}
              min={0}
              max={1.0}
              step={0.02}
              locked={locked}
              onChange={(v) => patch({ surfaceMatte: v })}
            />
            <SliderRow
              label="Fabric Normal"
              description="Twill woven cloth thread relief on dresses, shirts, skirts & sleeves."
              value={config.fabricNormalStrength}
              defaultValue={def.fabricNormalStrength}
              min={0}
              max={2.0}
              step={0.05}
              locked={locked}
              onChange={(v) => patch({ fabricNormalStrength: v })}
            />
            <SliderRow
              label="Leather Grain"
              description="Real pebbled leather grain on suits, boots, gloves, belts & corsets."
              value={config.leatherStrength}
              defaultValue={def.leatherStrength}
              min={0}
              max={2.0}
              step={0.05}
              locked={locked}
              onChange={(v) => patch({ leatherStrength: v })}
            />
            <SliderRow
              label="Hair Strands"
              description="Vertical silky hair strand grooves for richer anisotropic sheen."
              value={config.hairStrandStrength}
              defaultValue={def.hairStrandStrength}
              min={0}
              max={2.0}
              step={0.05}
              locked={locked}
              onChange={(v) => patch({ hairStrandStrength: v })}
            />
            <SliderRow
              label="Skin Micro-Texture"
              description="Soft organic dermal micro-relief (breaks up plastic shine without dark dots)."
              value={config.skinDetailStrength}
              defaultValue={def.skinDetailStrength}
              min={0}
              max={2.0}
              step={0.02}
              locked={locked}
              onChange={(v) => patch({ skinDetailStrength: v })}
            />
            <div className="space-y-1 pt-0.5">
              <div className="text-[9px] neon-ui opacity-80">Skin Material Mode</div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  onClick={() =>
                    patch({
                      enabled: true,
                      sweatStrength: 0.0,
                      sweatDewFilm: 0.46,
                      sweatPattern: 0.72,
                      sweatFlowSpeed: 0.0,
                    })
                  }
                  className={`min-h-[22px] px-1 rounded text-[8.5px] font-semibold border ${
                    config.sweatStrength < 0.05
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-80'
                  }`}
                >
                  Shiny + Pores
                </button>
                <button
                  onClick={() =>
                    patch({
                      enabled: true,
                      sweatStrength: 0.68,
                      sweatDewFilm: 0.42,
                      sweatPattern: 0.78,
                      sweatFlowSpeed: 0.0,
                    })
                  }
                  className={`min-h-[22px] px-1 rounded text-[8.5px] font-semibold border ${
                    config.sweatStrength >= 0.05 && config.sweatStrength < 0.92
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-80'
                  }`}
                >
                  Selective Sweat
                </button>
                <button
                  onClick={() =>
                    patch({
                      enabled: true,
                      sweatStrength: 1.12,
                      sweatDewFilm: 0.64,
                      sweatPattern: 0.62,
                      sweatFlowSpeed: 0.0,
                    })
                  }
                  className={`min-h-[22px] px-1 rounded text-[8.5px] font-semibold border ${
                    config.sweatStrength >= 0.92
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/20 bg-[#0d1016] neon-ui opacity-80'
                  }`}
                >
                  Heavy Sweat
                </button>
              </div>
            </div>
            <SliderRow
              label="Sweat Droplets"
              description="Seamless organic water beads layered over clean shiny skin pores."
              value={config.sweatStrength}
              defaultValue={def.sweatStrength}
              min={0}
              max={1.8}
              step={0.02}
              locked={locked}
              onChange={(v) => patch({ sweatStrength: v, enabled: v > 0 ? true : config.enabled })}
            />
            <SliderRow
              label="Wet Dew Sheen"
              description="Thin translucent glossy sheen over skin (works even with 0 droplets)."
              value={config.sweatDewFilm}
              defaultValue={def.sweatDewFilm}
              min={0}
              max={1.0}
              step={0.02}
              locked={locked}
              onChange={(v) => patch({ sweatDewFilm: v })}
            />
            <SliderRow
              label="Sweat Pattern (Islands)"
              description="Higher = more clean shiny skin + selective droplet clusters (0 = everywhere)."
              value={config.sweatPattern}
              defaultValue={def.sweatPattern}
              min={0}
              max={1.0}
              step={0.02}
              locked={locked}
              onChange={(v) => patch({ sweatPattern: v })}
            />
          </div>
        </div>

        {/* ADVANCED CONTROLS (Collapsible) */}
        <div className="pt-1.5 border-t border-white/15 space-y-1.5">
          <button
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between min-h-[24px] px-1.5 rounded border border-white/20 bg-[#0d1016] text-[9.5px] font-bold neon-ui hover:border-white/45"
          >
            <span className="uppercase tracking-wider">Advanced Properties (15)</span>
            {showAdvanced ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {showAdvanced && (
            <div className={`space-y-2 pt-1 ${locked || !config.enabled ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] neon-ui">Mapping Projection</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => patch({ useTriplanar: true })}
                    className={`min-h-[22px] px-2 rounded text-[9px] font-bold border ${
                      config.useTriplanar
                        ? 'border-white bg-zinc-800/90 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
                    }`}
                  >
                    3D Uniform
                  </button>
                  <button
                    onClick={() => patch({ useTriplanar: false })}
                    className={`min-h-[22px] px-2 rounded text-[9px] font-bold border ${
                      !config.useTriplanar
                        ? 'border-white bg-zinc-800/90 neon-cyan'
                        : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
                    }`}
                  >
                    Model UV
                  </button>
                </div>
              </div>
              <div className={`flex flex-col gap-1.5 ${locked ? 'pointer-events-none' : ''}`}>
                <SliderRow
                  label="Curve Seam Blend"
                  description="Smoothly crossfades 3D triplanar axes on curves to eliminate distortion & cut-offs."
                  value={config.triplanarSmoothness}
                  defaultValue={def.triplanarSmoothness}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ triplanarSmoothness: v })}
                />
                <SliderRow
                  label="Zoom-Out Retention"
                  description="Keeps cloth, leather & skin micro-detail visible at mid/far camera distances."
                  value={config.distanceRetention}
                  defaultValue={def.distanceRetention}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ distanceRetention: v })}
                />
                <SliderRow
                  label="Fabric Bump Depth"
                  description="Extra height-based cloth thread shadow & crease depth."
                  value={config.fabricBumpStrength}
                  defaultValue={def.fabricBumpStrength}
                  min={0}
                  max={2.0}
                  step={0.05}
                  locked={locked}
                  onChange={(v) => patch({ fabricBumpStrength: v })}
                />
                <SliderRow
                  label="Fabric Tile Scale"
                  description="Thread density (higher = finer weave, lower = chunky knit)."
                  value={config.fabricTileScale}
                  defaultValue={def.fabricTileScale}
                  min={2}
                  max={48}
                  step={1}
                  locked={locked}
                  onChange={(v) => patch({ fabricTileScale: v })}
                />
                <SliderRow
                  label="Leather Tile Scale"
                  description="Leather pebble grain density across suits, boots & straps."
                  value={config.leatherTileScale}
                  defaultValue={def.leatherTileScale}
                  min={2}
                  max={48}
                  step={1}
                  locked={locked}
                  onChange={(v) => patch({ leatherTileScale: v })}
                />
                <SliderRow
                  label="Hair Tile Scale"
                  description="Fine strand groove density across hair locks."
                  value={config.hairTileScale}
                  defaultValue={def.hairTileScale}
                  min={2}
                  max={48}
                  step={1}
                  locked={locked}
                  onChange={(v) => patch({ hairTileScale: v })}
                />
                <SliderRow
                  label="Skin Pores Scale"
                  description="Density of skin pores (higher = finer pores)."
                  value={config.skinTileScale}
                  defaultValue={def.skinTileScale}
                  min={4}
                  max={72}
                  step={1}
                  locked={locked}
                  onChange={(v) => patch({ skinTileScale: v })}
                />
                <SliderRow
                  label="Roughness Variation"
                  description="Breaks up flat plastic shine using bump height variation."
                  value={config.roughnessVariation}
                  defaultValue={def.roughnessVariation}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ roughnessVariation: v })}
                />
                <SliderRow
                  label="Specular Breakup"
                  description="Modulates specular highlights across threads & grain valleys."
                  value={config.specularBreakup}
                  defaultValue={def.specularBreakup}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ specularBreakup: v })}
                />
                <SliderRow
                  label="Face Smooth Scale"
                  description="Scales skin detail on face materials (lower keeps anime faces smooth)."
                  value={config.faceDetailScale}
                  defaultValue={def.faceDetailScale}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ faceDetailScale: v })}
                />
                <SliderRow
                  label="Sweat Droplet Scale"
                  description="Tiling density of sweat beads across torso, chest & thighs."
                  value={config.sweatTileScale}
                  defaultValue={def.sweatTileScale}
                  min={2}
                  max={24}
                  step={0.5}
                  locked={locked}
                  onChange={(v) => patch({ sweatTileScale: v })}
                />
                <SliderRow
                  label="Sweat Flow Speed"
                  description="Slow downward drift speed for active sweat droplets (0 = static beads)."
                  value={config.sweatFlowSpeed}
                  defaultValue={def.sweatFlowSpeed}
                  min={0}
                  max={1.5}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ sweatFlowSpeed: v })}
                />
                <SliderRow
                  label="Face Sweat Scale"
                  description="Scales sweat droplet intensity on face materials relative to body skin."
                  value={config.sweatFaceScale}
                  defaultValue={def.sweatFaceScale}
                  min={0}
                  max={1.0}
                  step={0.02}
                  locked={locked}
                  onChange={(v) => patch({ sweatFaceScale: v })}
                />
              </div>

              {/* Flip Normal Green Y Toggle */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[9.5px] neon-ui">Flip Normal Y (OpenGL / DX)</span>
                <button
                  onClick={() => patch({ flipNormalGreen: !config.flipNormalGreen })}
                  className={`min-h-[22px] px-2.5 rounded text-[9px] font-bold border ${
                    config.flipNormalGreen
                      ? 'border-white bg-zinc-800/90 neon-cyan'
                      : 'border-white/25 bg-[#0d1016] neon-ui opacity-75'
                  }`}
                >
                  {config.flipNormalGreen ? 'FLIPPED' : 'NORMAL'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Optional lightweight map preview sheet */}
        <div className="pt-1 border-t border-white/15 space-y-1.5">
          <button
            onClick={() => setShowPreview((v) => !v)}
            className="w-full flex items-center justify-between min-h-[22px] px-1.5 rounded border border-white/15 bg-[#0d1016] text-[9px] neon-ui opacity-85 hover:opacity-100"
          >
            <span className="flex items-center gap-1">
              <ImageIcon className="w-3 h-3" /> Active Map Reference Sheet
            </span>
            {showPreview ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
          {showPreview && (
            <img
              src={prevAllMapsUrl}
              alt="Fabric, Leather, Hair and Skin material normal and bump maps"
              loading="lazy"
              className="w-full rounded border border-white/20 bg-black/50"
            />
          )}
        </div>
      </div>
    );
  }
);
