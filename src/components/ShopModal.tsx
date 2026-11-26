import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Eye,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  getShopItemThumbnails,
  isCharacterWearableItem,
} from '../game/itemPreview3d';
import { SHOP_CATALOG } from '../game/shopCatalog';
import { CharacterConfig, ShopItem } from '../game/types';
import { ShopItem3DStage } from './ShopItem3DStage';

interface ShopModalProps {
  initialTab?: 'shop' | 'inventory';
  bankroll: number;
  character: CharacterConfig;
  ownedItems: string[];
  equippedProps: string[];
  buyingItemId: string | null;
  equippingItemId: string | null;
  errorMsg: string | null;
  lastPurchasedId: string | null;
  onBuyItem: (itemId: string) => void;
  onToggleEquip: (itemId: string, equip: boolean) => void;
  onClose: () => void;
}

type FilterTab = 'all' | ShopItem['category'];

function isItemEquipped(
  itemId: string,
  character: CharacterConfig,
  equippedProps: string[]
): boolean {
  if (itemId === 'hat_fedora_gold') return character.hatStyle === 'fedora_gold';
  if (itemId === 'shirt_silk_gold') return character.shirtStyle === 'silk_gold';
  if (itemId === 'shirt_suit_don') return character.shirtStyle === 'suit_don';
  if (itemId === 'acc_vip_glasses') return character.vipGlasses;
  if (itemId === 'acc_gold_watch') return character.goldWatch;
  if (itemId === 'prop_habano') {
    return character.cigar || equippedProps.includes('prop_habano');
  }
  if (itemId.startsWith('skill_')) return true;
  return equippedProps.includes(itemId);
}

export const ShopModal: React.FC<ShopModalProps> = ({
  initialTab = 'shop',
  bankroll,
  character,
  ownedItems,
  equippedProps,
  buyingItemId,
  equippingItemId,
  errorMsg,
  lastPurchasedId,
  onBuyItem,
  onToggleEquip,
  onClose,
}) => {
  const [section, setSection] = useState<'shop' | 'inventory'>(initialTab);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialTab === 'inventory' && ownedItems.length > 0) {
      return ownedItems[0];
    }
    return SHOP_CATALOG[0].id;
  });
  const [previewMode, setPreviewMode] = useState<'character' | 'object'>(
    'character'
  );

  useEffect(() => {
    setSection(initialTab);
    if (initialTab === 'inventory' && ownedItems.length > 0) {
      setSelectedId((cur) => (ownedItems.includes(cur) ? cur : ownedItems[0]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab]);

  const thumbnails = useMemo(() => getShopItemThumbnails(), []);

  const visibleItems = useMemo(() => {
    const base =
      section === 'inventory'
        ? SHOP_CATALOG.filter((item) => ownedItems.includes(item.id))
        : SHOP_CATALOG;
    return filter === 'all'
      ? base
      : base.filter((item) => item.category === filter);
  }, [filter, ownedItems, section]);

  const selectedItem =
    SHOP_CATALOG.find((i) => i.id === selectedId) ??
    visibleItems[0] ??
    SHOP_CATALOG[0];

  const selectedOwned = ownedItems.includes(selectedItem.id);
  const selectedEquipped =
    selectedOwned &&
    isItemEquipped(selectedItem.id, character, equippedProps);
  const selectedWearable = isCharacterWearableItem(selectedItem.id);
  const selectedIsSkill = selectedItem.category === 'habilidades';
  const canAfford = bankroll >= selectedItem.price;
  const buying = buyingItemId === selectedItem.id;
  const equipping = equippingItemId === selectedItem.id;
  const justBought = lastPurchasedId === selectedItem.id;

  const categoryIcon = (cat: ShopItem['category']) => {
    if (cat === 'ropa') return <Shirt className="w-3.5 h-3.5 text-amber-400" />;
    if (cat === 'objetos')
      return <Trophy className="w-3.5 h-3.5 text-emerald-400" />;
    return <Sparkles className="w-3.5 h-3.5 text-orange-400" />;
  };

  const categoryLabel = (cat: ShopItem['category']) => {
    if (cat === 'ropa') return 'Ropa / Oro';
    if (cat === 'objetos') return 'Objeto 3D';
    return 'Habilidad';
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 md:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col bg-[#120c09] border border-amber-500/35 rounded-xl shadow-2xl overflow-hidden">
        {/* Top Bar: Title, Shop/Inventory Switcher, Bankroll & Close */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-800">
          <div className="flex items-center gap-2 p-1 bg-stone-900 rounded-lg border border-stone-800">
            <button
              type="button"
              onClick={() => setSection('shop')}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                section === 'shop'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Tienda
            </button>
            <button
              type="button"
              onClick={() => {
                setSection('inventory');
                if (
                  ownedItems.length > 0 &&
                  !ownedItems.includes(selectedId)
                ) {
                  setSelectedId(ownedItems[0]);
                }
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                section === 'inventory'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <Backpack className="w-3.5 h-3.5" />
              Mi Inventario ({ownedItems.length})
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-stone-900 border border-amber-500/30 rounded-lg px-3.5 py-1.5 text-right">
              <div className="text-[10px] text-stone-400">Tu Banca</div>
              <div className="text-sm font-bold font-mono-nums text-amber-300">
                ${bankroll}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar tienda"
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-stone-800/80 bg-[#0d0806]">
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', 'Todo'],
                ['ropa', 'Ropa y Estilo'],
                ['objetos', 'Objetos 3D'],
                ['habilidades', 'Habilidades'],
              ] as [FilterTab, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  filter === val
                    ? 'bg-amber-500/20 border border-amber-400 text-amber-200'
                    : 'bg-stone-900 text-stone-300 hover:text-amber-200 border border-stone-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-stone-400 hidden sm:inline">
            Haz clic en cualquier artículo para ver su modelo 3D antes o después de comprar
          </span>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 px-4 py-2 rounded-lg bg-red-950/70 border border-red-500/40 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {/* Main Split Body: Left Item Grid + Right Live 3D Model Preview Stage */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Grid */}
          <div className="flex-1 overflow-y-auto p-4 md:p-5">
            {visibleItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <Backpack className="w-10 h-10 text-stone-600 mb-3" />
                <div className="text-sm font-bold text-stone-200">
                  {section === 'inventory'
                    ? 'Aún no tienes artículos en esta categoría'
                    : 'No hay artículos'}
                </div>
                <p className="text-xs text-stone-400 mt-1 max-w-xs">
                  Compra ropa, objetos de mesa o habilidades en la Tienda para verlos y equiparlos aquí.
                </p>
                {section === 'inventory' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSection('shop');
                      setFilter('all');
                    }}
                    className="mt-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold cursor-pointer"
                  >
                    Ir a la Tienda
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleItems.map((item) => {
                  const owned = ownedItems.includes(item.id);
                  const equipped =
                    owned && isItemEquipped(item.id, character, equippedProps);
                  const active = selectedItem.id === item.id;
                  const thumb = thumbnails[item.id];

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`text-left flex items-center gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 shadow-lg'
                          : owned
                          ? 'bg-emerald-950/20 border-emerald-500/35 hover:border-emerald-400/60'
                          : 'bg-stone-900/85 border-stone-800 hover:border-amber-500/45'
                      }`}
                    >
                      {/* 3D Thumbnail */}
                      <div className="w-16 h-16 shrink-0 rounded-lg bg-[#0b0705] border border-stone-800 flex items-center justify-center overflow-hidden">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          categoryIcon(item.category)
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1 text-[10px] font-semibold text-stone-400">
                            {categoryIcon(item.category)}
                            {categoryLabel(item.category)}
                          </span>
                          {owned ? (
                            <span
                              className={`text-[10px] font-bold ${
                                equipped ? 'text-emerald-400' : 'text-amber-300'
                              }`}
                            >
                              {equipped ? 'Equipado' : 'En Inventario'}
                            </span>
                          ) : (
                            <span className="font-mono-nums text-xs font-bold text-amber-300">
                              ${item.price}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold text-amber-50 truncate mt-0.5">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-amber-300/85 truncate mt-0.5">
                          {item.perkText}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Live 3D Model Preview & Action Panel */}
          <aside className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-stone-800 bg-[#0d0806] p-4 md:p-5 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] uppercase tracking-wider font-bold text-amber-400 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  Previsualización 3D
                </span>
                {selectedWearable && (
                  <div className="flex items-center gap-1 p-0.5 bg-stone-900 rounded-md border border-stone-800">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('character')}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                        previewMode === 'character'
                          ? 'bg-amber-500 text-stone-950'
                          : 'text-stone-300'
                      }`}
                    >
                      <User className="w-3 h-3" />
                      En Ti
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('object')}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        previewMode === 'object'
                          ? 'bg-amber-500 text-stone-950'
                          : 'text-stone-300'
                      }`}
                    >
                      Objeto
                    </button>
                  </div>
                )}
              </div>

              {/* Interactive 3D Viewport */}
              <div className="rounded-xl bg-[#160e0a] border border-amber-500/25 overflow-hidden relative">
                <ShopItem3DStage
                  itemId={selectedItem.id}
                  character={character}
                  viewMode={previewMode}
                />
                <div className="text-center pb-2 text-[10px] text-stone-400">
                  Arrastra para rotar el modelo 360°
                </div>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-amber-50">
                    {selectedItem.name}
                  </h3>
                  {!selectedOwned && (
                    <span className="font-mono-nums text-sm font-bold text-amber-300">
                      ${selectedItem.price}
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                  {selectedItem.description}
                </p>
                <div className="mt-2.5 px-3 py-2 rounded-lg bg-stone-900/90 border border-stone-800 text-xs text-amber-300 font-semibold">
                  Ventaja: {selectedItem.perkText}
                </div>
              </div>

              {justBought && (
                <div className="mt-3 px-3 py-2 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 font-semibold flex items-center justify-between gap-2">
                  <span>¡Guardado en tu Inventario!</span>
                  {section === 'shop' && (
                    <button
                      type="button"
                      onClick={() => setSection('inventory')}
                      className="underline text-amber-300 cursor-pointer shrink-0"
                    >
                      Ver Inventario
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-stone-800">
              {!selectedOwned ? (
                <button
                  type="button"
                  disabled={!canAfford || buying}
                  onClick={() => onBuyItem(selectedItem.id)}
                  className={`w-full py-2.5 rounded-lg text-xs font-bold transition-colors ${
                    canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer shadow-lg'
                      : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  {buying
                    ? 'Comprando...'
                    : canAfford
                    ? `Comprar y Equipar ($${selectedItem.price})`
                    : `Te faltan $${selectedItem.price - bankroll}`}
                </button>
              ) : selectedIsSkill ? (
                <div className="w-full py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Habilidad Activa en tu Inventario
                </div>
              ) : (
                <button
                  type="button"
                  disabled={equipping}
                  onClick={() =>
                    onToggleEquip(selectedItem.id, !selectedEquipped)
                  }
                  className={`w-full py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                    selectedEquipped
                      ? 'bg-stone-800 hover:bg-stone-700 border border-emerald-500/40 text-emerald-300'
                      : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {equipping
                    ? 'Actualizando...'
                    : selectedEquipped
                    ? 'Equipado (Clic para quitar)'
                    : 'Equipar ahora'}
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
