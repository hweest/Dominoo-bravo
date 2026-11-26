import React, { useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Dices,
  Lock,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Sparkles,
  User,
} from 'lucide-react';
import { CUBAN_NICKNAMES } from '../game/cubanSlang';
import { getStudioOptionThumbnails } from '../game/itemPreview3d';
import {
  CharacterConfig,
  FacialHairStyle,
  HatStyle,
  ShirtStyle,
} from '../game/types';

interface CharacterStudioModalProps {
  character: CharacterConfig;
  ownedItems: string[];
  onChangeCharacter: (next: CharacterConfig) => void;
  onRotateStudio: (deltaYaw: number) => void;
  onSaveAndClose: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
}

const SKIN_SWATCHES: [string, string][] = [
  ['#f2c8a2', 'Claro'],
  ['#d89b6c', 'Trigueño'],
  ['#c68652', 'Canela'],
  ['#9b6039', 'Moreno'],
  ['#673c22', 'Oscuro'],
];

const PANTS_SWATCHES: [string, string][] = [
  ['#1e293b', 'Azul Noche'],
  ['#292524', 'Café'],
  ['#09090b', 'Negro'],
  ['#d6c7ad', 'Lino'],
  ['#3f2e21', 'Tabaco'],
];

const HAT_OPTIONS: { id: HatStyle; label: string; shopItem?: string }[] = [
  { id: 'panama', label: 'Panamá' },
  { id: 'cap', label: 'Gorra' },
  { id: 'fade', label: 'Cerquillo' },
  { id: 'bald', label: 'Calvo' },
  { id: 'fedora_gold', label: 'Padrino Oro', shopItem: 'hat_fedora_gold' },
];

const SHIRT_OPTIONS: { id: ShirtStyle; label: string; shopItem?: string }[] = [
  { id: 'guayabera_white', label: 'Guayabera' },
  { id: 'guayabera_blue', label: 'Azul Habana' },
  { id: 'red_brava', label: 'Roja Brava' },
  { id: 'vest_black', label: 'Chaleco' },
  { id: 'silk_gold', label: 'Seda Dorada', shopItem: 'shirt_silk_gold' },
  { id: 'suit_don', label: 'Traje de Don', shopItem: 'shirt_suit_don' },
];

const FACIAL_OPTIONS: [FacialHairStyle, string][] = [
  ['none', 'Limpio'],
  ['mustache', 'Bigote'],
  ['goatee', 'Candado'],
];

export const CharacterStudioModal: React.FC<CharacterStudioModalProps> = ({
  character,
  ownedItems,
  onChangeCharacter,
  onRotateStudio,
  onSaveAndClose,
  onOpenShop,
  onOpenInventory,
}) => {
  const [tab, setTab] = useState<'identidad' | 'cara' | 'ropa'>('identidad');
  const thumbs = useMemo(() => getStudioOptionThumbnails(), []);

  const randomName = () => {
    const others = CUBAN_NICKNAMES.filter((n) => n !== character.name);
    const picked = others[Math.floor(Math.random() * others.length)];
    onChangeCharacter({ ...character, name: picked });
  };

  const renderThumb = (key: string, alt: string) => {
    const src = thumbs[key];
    if (!src) return null;
    return (
      <div className="w-11 h-11 shrink-0 rounded-md bg-[#090604] border border-stone-800/90 flex items-center justify-center overflow-hidden">
        <img src={src} alt={alt} className="w-full h-full object-contain" />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col md:flex-row pointer-events-none">
      {/* Open viewport for 3D character on pedestal + rotation controls */}
      <div className="flex-1 flex flex-col justify-between p-4 md:p-6 min-h-0">
        <div className="pointer-events-auto self-start bg-[#100a08]/90 border border-amber-500/30 rounded-xl px-4 py-2 shadow-xl">
          <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
            Taller de Personaje 3D
          </div>
          <div className="font-display text-lg md:text-xl font-bold text-amber-50">
            {character.name.trim() || 'El Asere'}
          </div>
        </div>

        <div className="pointer-events-auto self-center flex items-center gap-2 bg-[#100a08]/90 border border-amber-500/25 rounded-xl px-3 py-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => onRotateStudio(-0.65)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-amber-200 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Girar Izq
          </button>
          <span className="text-xs text-stone-400 px-2 hidden lg:inline">
            Arrastra para rotar 360°
          </span>
          <button
            type="button"
            onClick={() => onRotateStudio(0.65)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-amber-200 text-xs font-semibold cursor-pointer"
          >
            Girar Der
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right-hand (desktop) / Bottom (mobile) Sims-style CAS editing drawer */}
      <aside className="pointer-events-auto w-full md:w-[400px] lg:w-[430px] h-[46vh] md:h-full bg-[#100a08]/95 border-t md:border-t-0 md:border-l border-amber-500/25 flex flex-col justify-between p-5 md:p-6 overflow-y-auto shadow-2xl shrink-0">
        <div>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-amber-50">
                Edita tu Jugador
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Previsualización 3D de cada prenda y estilo
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenInventory}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Backpack className="w-3.5 h-3.5 text-amber-300" />
                ({ownedItems.length})
              </button>
              <button
                type="button"
                onClick={onOpenShop}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Tienda
              </button>
            </div>
          </div>

          {/* Studio Category Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-900 rounded-lg border border-stone-800 mb-5">
            <button
              type="button"
              onClick={() => setTab('identidad')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'identidad'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Identidad
            </button>
            <button
              type="button"
              onClick={() => setTab('cara')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'cara'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Cara y Pelo
            </button>
            <button
              type="button"
              onClick={() => setTab('ropa')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'ropa'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Ropa y Oro
            </button>
          </div>

          {tab === 'identidad' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="studio-name-input"
                  className="block text-xs font-medium text-stone-300 mb-1.5"
                >
                  Nombre / Apodo en la Cantina
                </label>
                <div className="flex gap-2">
                  <input
                    id="studio-name-input"
                    type="text"
                    maxLength={18}
                    value={character.name}
                    onChange={(e) =>
                      onChangeCharacter({ ...character, name: e.target.value })
                    }
                    placeholder="Ej: El Asere"
                    className="flex-1 bg-stone-900 border border-stone-700 focus:border-amber-400 outline-none rounded-lg px-3.5 py-2 text-sm text-amber-50"
                  />
                  <button
                    type="button"
                    onClick={randomName}
                    className="px-3.5 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-300 cursor-pointer flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    <Dices className="w-4 h-4" />
                    Aleatorio
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Tono de Piel (Vista 3D)
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {SKIN_SWATCHES.map(([hex, label]) => {
                    const active = character.skinColor === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onChangeCharacter({ ...character, skinColor: hex })
                        }
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500/18 border-amber-400 text-amber-100'
                            : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-600'
                        }`}
                      >
                        {renderThumb(`skin_${hex}`, label)}
                        <span className="text-[10px] font-semibold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Pantalón y Zapatos (Vista 3D)
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {PANTS_SWATCHES.map(([hex, label]) => {
                    const active = character.pantsColor === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onChangeCharacter({ ...character, pantsColor: hex })
                        }
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-500/18 border-amber-400 text-amber-100'
                            : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-600'
                        }`}
                      >
                        {renderThumb(`pants_${hex}`, label)}
                        <span className="text-[10px] font-semibold truncate w-full text-center">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'cara' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Sombrero o Corte
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {HAT_OPTIONS.map((opt) => {
                    const locked =
                      Boolean(opt.shopItem) &&
                      !ownedItems.includes(opt.shopItem!);
                    const active = character.hatStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenShop();
                            return;
                          }
                          onChangeCharacter({ ...character, hatStyle: opt.id });
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : locked
                            ? 'bg-stone-950 border-stone-800 text-stone-400 hover:border-amber-500/40'
                            : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        {renderThumb(`hat_${opt.id}`, opt.label)}
                        <div className="flex-1 text-left min-w-0">
                          <div className="truncate">{opt.label}</div>
                          {locked && (
                            <div className="text-[10px] text-amber-500 flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3" />
                              Tienda
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Barba / Bigote
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {FACIAL_OPTIONS.map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        onChangeCharacter({ ...character, facialHair: val })
                      }
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                        character.facialHair === val
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-stone-900 border-stone-800 text-stone-300'
                      }`}
                    >
                      {renderThumb(`facial_${val}`, label)}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Lentes y Tabaco
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCharacter({
                        ...character,
                        glasses: !character.glasses,
                        vipGlasses: false,
                      })
                    }
                    className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      character.glasses && !character.vipGlasses
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-stone-900 border-stone-800 text-stone-300'
                    }`}
                  >
                    {renderThumb('acc_glasses', 'Lentes Clásicos')}
                    <span className="text-left">Lentes Clásicos</span>
                  </button>

                  {(() => {
                    const vipLocked = !ownedItems.includes('acc_vip_glasses');
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (vipLocked) {
                            onOpenShop();
                            return;
                          }
                          onChangeCharacter({
                            ...character,
                            vipGlasses: !character.vipGlasses,
                            glasses: false,
                          });
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          character.vipGlasses
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : vipLocked
                            ? 'bg-stone-950 border-stone-800 text-stone-400 hover:border-amber-500/40'
                            : 'bg-stone-900 border-stone-800 text-stone-300'
                        }`}
                      >
                        {renderThumb('acc_vip_glasses', 'Gafas Aviador VIP')}
                        <div className="flex-1 text-left min-w-0">
                          <div className="truncate">Aviador VIP</div>
                          {vipLocked && (
                            <div className="text-[10px] text-amber-500 flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3" />
                              Tienda
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })()}

                  {(() => {
                    const cigarLocked = !ownedItems.includes('prop_habano');
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (cigarLocked) {
                            onOpenShop();
                            return;
                          }
                          onChangeCharacter({
                            ...character,
                            cigar: !character.cigar,
                          });
                        }}
                        className={`col-span-2 flex items-center gap-3 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          character.cigar
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : cigarLocked
                            ? 'bg-stone-950 border-stone-800 text-stone-400 hover:border-amber-500/40'
                            : 'bg-stone-900 border-stone-800 text-stone-300'
                        }`}
                      >
                        {renderThumb('prop_habano', 'Tabaco Habano')}
                        <div className="flex-1 text-left">
                          <div>Tabaco Habano en Boca</div>
                          {cigarLocked && (
                            <div className="text-[10px] text-amber-500 flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3" />
                              Desbloquear en Tienda
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {tab === 'ropa' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Camisa / Guayabera / Traje
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SHIRT_OPTIONS.map((opt) => {
                    const locked =
                      Boolean(opt.shopItem) &&
                      !ownedItems.includes(opt.shopItem!);
                    const active = character.shirtStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onOpenShop();
                            return;
                          }
                          onChangeCharacter({
                            ...character,
                            shirtStyle: opt.id,
                          });
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : locked
                            ? 'bg-stone-950 border-stone-800 text-stone-400 hover:border-amber-500/40'
                            : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        {renderThumb(`shirt_${opt.id}`, opt.label)}
                        <div className="flex-1 text-left min-w-0">
                          <div className="truncate">{opt.label}</div>
                          {locked && (
                            <div className="text-[10px] text-amber-500 flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3" />
                              Tienda
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-stone-300 mb-2">
                  Joyería y Prendas
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCharacter({
                        ...character,
                        goldChain: !character.goldChain,
                      })
                    }
                    className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                      character.goldChain
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-stone-900 border-stone-800 text-stone-300'
                    }`}
                  >
                    {renderThumb('acc_gold_chain', 'Cadena de Oro')}
                    <span className="text-left">Cadena de Oro</span>
                  </button>

                  {(() => {
                    const watchLocked = !ownedItems.includes('acc_gold_watch');
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (watchLocked) {
                            onOpenShop();
                            return;
                          }
                          onChangeCharacter({
                            ...character,
                            goldWatch: !character.goldWatch,
                          });
                        }}
                        className={`flex items-center gap-2.5 p-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                          character.goldWatch
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : watchLocked
                            ? 'bg-stone-950 border-stone-800 text-stone-400 hover:border-amber-500/40'
                            : 'bg-stone-900 border-stone-800 text-stone-300'
                        }`}
                      >
                        {renderThumb('acc_gold_watch', 'Reloj de Oro')}
                        <div className="flex-1 text-left min-w-0">
                          <div className="truncate">Reloj de Oro</div>
                          {watchLocked && (
                            <div className="text-[10px] text-amber-500 flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3" />
                              Tienda
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-stone-800 mt-5">
          <button
            type="button"
            onClick={onSaveAndClose}
            className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <Check className="w-4 h-4" />
            Guardar y Volver al Lobby
          </button>
        </div>
      </aside>
    </div>
  );
};
