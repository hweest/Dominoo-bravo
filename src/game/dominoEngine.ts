import {
  BoardAnchor,
  BoardState,
  DominoTile,
  PlacedTile,
  PlaySide,
} from './types';

export const TILE_W = 0.44;
export const TILE_H = 0.14;
export const TILE_L = 0.88;
const TILE_GAP = 0.025;
const TURN_X = 3.9;
const LANE_Z = 1.95;

export function createDominoSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({
        id: `${a}-${b}`,
        a,
        b,
        isDouble: a === b,
        pipSum: a + b,
      });
    }
  }
  return tiles;
}

export function shuffleTiles(tiles: DominoTile[]): DominoTile[] {
  const arr = [...tiles];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createEmptyBoard(): BoardState {
  return {
    placed: [],
    leftEnd: null,
    rightEnd: null,
    leftAnchor: null,
    rightAnchor: null,
  };
}

export function getValidSides(
  tile: DominoTile,
  board: BoardState
): PlaySide[] {
  if (board.placed.length === 0) {
    return ['right'];
  }
  const sides: PlaySide[] = [];
  if (tile.a === board.leftEnd || tile.b === board.leftEnd) {
    sides.push('left');
  }
  if (tile.a === board.rightEnd || tile.b === board.rightEnd) {
    // If both ends have the same value and tile matches, allow choosing either side
    sides.push('right');
  }
  return sides;
}

export function computePlacementPreview(
  tile: DominoTile,
  side: PlaySide,
  board: BoardState
): {
  x: number;
  z: number;
  angleY: number;
  newOpenVal: number;
  nextAnchor: BoardAnchor;
} {
  if (board.placed.length === 0) {
    const angleY = tile.isDouble ? 0 : Math.PI / 2;
    return {
      x: 0,
      z: 0,
      angleY,
      newOpenVal: tile.b,
      nextAnchor: {
        x: tile.isDouble ? TILE_W / 2 + TILE_GAP : TILE_L / 2 + TILE_GAP,
        z: 0,
        dirX: 1,
        dirZ: 0,
        openVal: tile.b,
      },
    };
  }

  const anchor = side === 'left' ? board.leftAnchor! : board.rightAnchor!;
  const turnSignZ = side === 'left' ? -1 : 1;
  let dirX = anchor.dirX;
  let dirZ = anchor.dirZ;
  let cx = anchor.x;
  let cz = anchor.z;

  const isHorizontal = Math.abs(dirX) === 1;
  const extentAlongDir = tile.isDouble ? TILE_W : TILE_L;

  // Check if we need to turn the snake path so tiles stay nicely on the table
  const prevHalfPerp = anchor.lastWasDouble ? TILE_L / 2 : TILE_W / 2;
  if (isHorizontal) {
    if (
      (dirX === 1 && side === 'right' && anchor.x >= TURN_X && Math.abs(anchor.z) < 0.5) ||
      (dirX === -1 && side === 'left' && anchor.x <= -TURN_X && Math.abs(anchor.z) < 0.5)
    ) {
      // Turn 90 degrees toward top (-Z for left) or bottom (+Z for right)
      cx = anchor.x - dirX * (TILE_W / 2 + TILE_GAP);
      cz = anchor.z + turnSignZ * (prevHalfPerp + TILE_GAP);
      dirX = 0;
      dirZ = turnSignZ;
    }
  } else {
    if (
      (dirZ === 1 && anchor.z >= LANE_Z) ||
      (dirZ === -1 && anchor.z <= -LANE_Z)
    ) {
      // Turn 90 degrees back inward across the table
      const inwardDirX = side === 'right' ? -1 : 1;
      cx = anchor.x + inwardDirX * (prevHalfPerp + TILE_GAP);
      cz = anchor.z - dirZ * (TILE_W / 2 + TILE_GAP);
      dirX = inwardDirX;
      dirZ = 0;
    }
  }

  const tileCenterX = cx + dirX * (extentAlongDir / 2);
  const tileCenterZ = cz + dirZ * (extentAlongDir / 2);

  // Determine exact orientation so matching value faces INWARD (-dir)
  let angleY = 0;
  let newOpenVal = tile.a;

  if (tile.isDouble) {
    // Double sits perpendicular to travel direction
    angleY = Math.abs(dirX) === 1 ? 0 : Math.PI / 2;
    newOpenVal = tile.a;
  } else {
    if (tile.a === anchor.openVal) {
      // 'a' (-Z local) faces inward (-dir), so 'b' (+Z local) faces outward (+dir)
      angleY = Math.atan2(dirX, dirZ);
      newOpenVal = tile.b;
    } else {
      // 'b' (+Z local) faces inward (-dir), so 'a' (-Z local) faces outward (+dir)
      angleY = Math.atan2(-dirX, -dirZ);
      newOpenVal = tile.a;
    }
  }

  const nextX = tileCenterX + dirX * (extentAlongDir / 2 + TILE_GAP);
  const nextZ = tileCenterZ + dirZ * (extentAlongDir / 2 + TILE_GAP);

  return {
    x: tileCenterX,
    z: tileCenterZ,
    angleY,
    newOpenVal,
    nextAnchor: {
      x: nextX,
      z: nextZ,
      dirX,
      dirZ,
      openVal: newOpenVal,
      lastWasDouble: tile.isDouble,
    },
  };
}

export function applyTileToBoard(
  tile: DominoTile,
  side: PlaySide,
  board: BoardState,
  owner: 'player' | 'rival'
): BoardState {
  if (board.placed.length === 0) {
    const angleY = tile.isDouble ? 0 : Math.PI / 2;
    const halfSpan = tile.isDouble ? TILE_W / 2 : TILE_L / 2;
    const firstPlaced: PlacedTile = {
      tile,
      x: 0,
      z: 0,
      angleY,
      leftVal: tile.a,
      rightVal: tile.b,
      owner,
      isFirst: true,
    };
    return {
      placed: [firstPlaced],
      leftEnd: tile.a,
      rightEnd: tile.b,
      leftAnchor: {
        x: -(halfSpan + TILE_GAP),
        z: 0,
        dirX: -1,
        dirZ: 0,
        openVal: tile.a,
      },
      rightAnchor: {
        x: halfSpan + TILE_GAP,
        z: 0,
        dirX: 1,
        dirZ: 0,
        openVal: tile.b,
      },
    };
  }

  const preview = computePlacementPreview(tile, side, board);
  const placedTile: PlacedTile = {
    tile,
    x: preview.x,
    z: preview.z,
    angleY: preview.angleY,
    leftVal: side === 'left' ? preview.newOpenVal : board.leftEnd!,
    rightVal: side === 'right' ? preview.newOpenVal : board.rightEnd!,
    owner,
    isFirst: false,
  };

  return {
    placed: [...board.placed, placedTile],
    leftEnd: side === 'left' ? preview.newOpenVal : board.leftEnd,
    rightEnd: side === 'right' ? preview.newOpenVal : board.rightEnd,
    leftAnchor: side === 'left' ? preview.nextAnchor : board.leftAnchor,
    rightAnchor: side === 'right' ? preview.nextAnchor : board.rightAnchor,
  };
}

export function hasAnyValidMove(
  hand: DominoTile[],
  board: BoardState
): boolean {
  return hand.some((t) => getValidSides(t, board).length > 0);
}

export function findRecommendedMove(
  hand: DominoTile[],
  board: BoardState
): { tile: DominoTile; side: PlaySide } | null {
  let best: { tile: DominoTile; side: PlaySide; score: number } | null = null;

  const counts = new Map<number, number>();
  for (const t of hand) {
    counts.set(t.a, (counts.get(t.a) ?? 0) + 1);
    if (!t.isDouble) counts.set(t.b, (counts.get(t.b) ?? 0) + 1);
  }

  for (const tile of hand) {
    const sides = getValidSides(tile, board);
    for (const side of sides) {
      let score = tile.pipSum * 1.4;
      if (tile.isDouble) score += 8; // Dump heavy doubles early
      const preview = computePlacementPreview(tile, side, board);
      // Prefer leaving an open number we hold more copies of
      score += (counts.get(preview.newOpenVal) ?? 0) * 3.2;
      if (!best || score > best.score) {
        best = { tile, side, score };
      }
    }
  }
  return best ? { tile: best.tile, side: best.side } : null;
}

export function chooseRivalMove(
  rivalHand: DominoTile[],
  board: BoardState,
  difficulty: number,
  rattled: boolean
): { tile: DominoTile; side: PlaySide } | null {
  const options: { tile: DominoTile; side: PlaySide; score: number }[] = [];
  const counts = new Map<number, number>();
  for (const t of rivalHand) {
    counts.set(t.a, (counts.get(t.a) ?? 0) + 1);
    if (!t.isDouble) counts.set(t.b, (counts.get(t.b) ?? 0) + 1);
  }

  for (const tile of rivalHand) {
    const sides = getValidSides(tile, board);
    for (const side of sides) {
      const preview = computePlacementPreview(tile, side, board);
      const strategicScore =
        tile.pipSum * 1.3 +
        (tile.isDouble ? 7 : 0) +
        (counts.get(preview.newOpenVal) ?? 0) * 2.8;
      options.push({ tile, side, score: strategicScore });
    }
  }

  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score);

  // If rattled by player's high Aura or lower difficulty, rival may pick suboptimal move
  const smartChance = rattled ? Math.max(0.25, difficulty - 0.35) : difficulty;
  if (Math.random() <= smartChance || options.length === 1) {
    return { tile: options[0].tile, side: options[0].side };
  }
  const idx = Math.floor(Math.random() * options.length);
  return { tile: options[idx].tile, side: options[idx].side };
}

export function sumPips(hand: DominoTile[]): number {
  return hand.reduce((acc, t) => acc + t.pipSum, 0);
}
