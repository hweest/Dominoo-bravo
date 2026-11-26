export type SlangEvent =
  | 'drink'
  | 'slam'
  | 'double'
  | 'win'
  | 'lose'
  | 'intimidate'
  | 'empingue'
  | 'rivalPlay';

const MILD_LINES: Record<SlangEvent, string[]> = {
  drink: [
    '¡Qué fría está esta cerveza, asere!',
    'Salud, consorte. Vamos a calentar la muñeca.',
    'Un traguito pa’ soltar la mano, mi hermano.',
  ],
  slam: [
    '¡Coge esa ahí, mi socio!',
    '¡Suave pero seguro, asere!',
    'Ahí va la mía, respira hondo.',
  ],
  double: [
    '¡Doble en mesa! Míralo ahí.',
    '¡Cuadra eso si puedes, hermano!',
  ],
  win: [
    '¡Agua pa’ los pollos! Mano pa’ la casa.',
    '¡Se acabó lo que se daba, asere!',
  ],
  lose: [
    'Esta me la cobro en la que viene.',
    'Tuviste suerte esta vez, socio.',
  ],
  intimidate: ['¡Mírame a los ojos y suelta el billete!'],
  empingue: ['¡Ponte pa’ lo tuyo que vengo duro!'],
  rivalPlay: ['A ver qué haces con esta, asere.', 'Cógela suave ahí.'],
};

const ENTONAO_LINES: Record<SlangEvent, string[]> = {
  drink: [
    '¡Aché! Con este trago ya te estoy viendo las fichas, coño.',
    '¡Esta cerveza me subió el voltaje, consorte!',
    '¡Otro buche más y te barro la mesa entera!',
  ],
  slam: [
    '¡Toma mango ahí, compadre!',
    '¡Chúpate esa mandarina, asere!',
    '¡Dale candela a la lata, que esto es mío!',
  ],
  double: [
    '¡Tumba ese muerto, consorte! ¡Doble!',
    '¡Ahí te dejé ese hueso pa’ que lo roas, coño!',
  ],
  win: [
    '¡Pa’ tu casa a dormir, mi hermano!',
    '¡Cobra ahí, que hoy vine inspirao!',
  ],
  lose: [
    '¡Coño, me dormí en los laureles!',
    '¡Qué salación, acere! Dame otra fría.',
  ],
  intimidate: ['¡Suelta la plata ya, que estás temblando!'],
  empingue: [
    '¡Me tienes la sangre hirviendo, consorte!',
    '¡Suelta la ficha rápido, que me estoy empingando!',
  ],
  rivalPlay: ['¿Y esa basurita qué es?', '¡Aguanta presión, asere!'],
};

const EMPINGAO_LINES: Record<SlangEvent, string[]> = {
  drink: [
    '¡Cojones! ¡Esta cerveza me puso más empingao que nunca!',
    '¡Me cago en la madre que me parió, qué aura tengo hoy!',
    '¡Dale, otro trago más, que hoy rompo la mesa, pinga!',
    '¡Estoy borracho pero más duro que el acero, singao!',
  ],
  slam: [
    '¡Tranca esa pinga ahí, comepinga!',
    '¡Coge ahí, singao! ¡A ver si puedes con esto!',
    '¡Toma piedra, cabrón! ¡Aquí mando yo!',
    '¡Vaya, qué cojones tiene esta ficha, coño!',
  ],
  double: [
    '¡ME CAGO EN DIEZ! ¡CHÚPATE ESE DOBLE, SINGAO!',
    '¡PUM! ¡Ahí te partí la mesa en dos, cabrón!',
    '¡Qué pinga de golpe! ¡Tiembla ahí!',
  ],
  win: [
    '¡PA’ TU CASA, SINGAO! ¡LÁVATE EL CULO CON AGUA FRÍA!',
    '¡SOY EL REY DE ESTA PINGA DE MESA, COÑO!',
    '¡CAPICÚA Y PA’ LA CALLE, COMEPINGA!',
  ],
  lose: [
    '¡Me cago en la hostia, qué pinga de mala suerte!',
    '¡Coño, cabrón, esa te salió de pura leche!',
  ],
  intimidate: [
    '¡Suelta los cincuenta pesos ahora mismo, singao, que te parto la mesa!',
    '¡Estás cagao hasta las patas, cabrón! ¡Pon el billete!',
  ],
  empingue: [
    '¡ME TIENES EMPINGAO DE VERDAD, COMEPINGA!',
    '¡Suelta la ficha ya, cojones, que me voy a parar de aquí!',
    '¡Ni con brujería me ganas hoy, singao!',
    '¡Qué pinga estás pensando tanto, cabrón?!',
  ],
  rivalPlay: [
    '¡Esa mierda no asusta a nadie, asere!',
    '¡Prepárate que te voy a dar agua por la nariz, cabrón!',
  ],
};

export const CUBAN_NICKNAMES = [
  'El Asere',
  'Yosvani',
  'El Guajiro',
  'Chicho Brava',
  'El Padrino',
  'Papito',
  'El Mulato',
  'Lazaro',
  'El Pintor',
  'Reynaldo',
];

export function pickCubanLine(event: SlangEvent, empingue: number): string {
  const pool =
    empingue >= 60
      ? EMPINGAO_LINES[event]
      : empingue >= 25
      ? ENTONAO_LINES[event]
      : MILD_LINES[event];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getEmpingueLabel(empingue: number): string {
  if (empingue >= 80) return 'Empingao Total';
  if (empingue >= 55) return 'Borracho Bravo';
  if (empingue >= 30) return 'Calentándose';
  return 'Sereno';
}
