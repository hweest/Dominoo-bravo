import { ShopItem } from './types';

export const SHOP_CATALOG: ShopItem[] = [
  // Ropa y Estilo (3D Avatar Cosmetics)
  {
    id: 'hat_fedora_gold',
    name: 'Sombrero del Padrino',
    category: 'ropa',
    price: 220,
    description: 'Fedora negro con cinta de oro puro para tu personaje 3D.',
    perkText: 'Estilo 3D exclusivo',
  },
  {
    id: 'shirt_silk_gold',
    name: 'Guayabera Seda Dorada',
    category: 'ropa',
    price: 280,
    description: 'Guayabera blanca con bordados y botones de oro brillante.',
    perkText: 'Estilo 3D exclusivo',
  },
  {
    id: 'shirt_suit_don',
    name: 'Traje Negro de Don',
    category: 'ropa',
    price: 420,
    description: 'Saco elegante de cantina con pañuelo rojo y solapa dorada.',
    perkText: 'Estilo 3D exclusivo',
  },
  {
    id: 'acc_vip_glasses',
    name: 'Gafas Aviador VIP',
    category: 'ropa',
    price: 160,
    description: 'Lentes de espejo dorado para ocultar tu mirada en la mesa.',
    perkText: 'Accesorio 3D exclusivo',
  },
  {
    id: 'acc_gold_watch',
    name: 'Reloj de Oro Macizo',
    category: 'ropa',
    price: 240,
    description: 'Reloj brillante en tu muñeca cuando lanzas las fichas.',
    perkText: 'Accesorio 3D exclusivo',
  },

  // Objetos de Mesa (3D Props + Passive Buffs)
  {
    id: 'prop_habano',
    name: 'Tabaco Habano',
    category: 'objetos',
    price: 240,
    description: 'Puro cubano encendido en cenicero de bronce sobre la mesa.',
    perkText: '+10 Aura inicial en cada ronda',
  },
  {
    id: 'prop_tarro_maestro',
    name: 'Tarro de Cristal Maestro',
    category: 'objetos',
    price: 320,
    description: 'Mejora el tarro de cerveza con borde dorado.',
    perkText: '+8 Aura extra por cada cerveza',
  },
  {
    id: 'prop_marfil_imperial',
    name: 'Fichas Marfil Imperial',
    category: 'objetos',
    price: 380,
    description: 'Tus fichas brillan con borde imperial dorado en la mesa.',
    perkText: '+10% adicional en premios ganados',
  },

  // Habilidades (Gameplay Skills)
  {
    id: 'skill_higado_acero',
    name: 'Hígado de Acero',
    category: 'habilidades',
    price: 260,
    description: 'Aguantas más candela sin gastar tu banca en tragos.',
    perkText: 'Cerveza gratis ($0) y +30 Aura',
  },
  {
    id: 'skill_vista_aguila',
    name: 'Vista de Águila',
    category: 'habilidades',
    price: 380,
    description: 'Lectura fría desde la primera ficha repartida.',
    perkText: 'Empiezas cada ronda viendo 1 ficha rival',
  },
  {
    id: 'skill_mano_pesada',
    name: 'Mano Pesada',
    category: 'habilidades',
    price: 460,
    description: 'Tus dobles caen como martillo sobre el paño.',
    perkText: '+25% puntos extra al ganar con cierre doble',
  },
  {
    id: 'skill_tranca_maestra',
    name: 'Tranca Maestra',
    category: 'habilidades',
    price: 550,
    description: 'Lectura callejera para destapar una ficha escondida del rival.',
    perkText: 'Revela 1 ficha rival oculta (1 vez/ronda)',
  },
];

export function getShopItem(id: string): ShopItem | undefined {
  return SHOP_CATALOG.find((item) => item.id === id);
}
