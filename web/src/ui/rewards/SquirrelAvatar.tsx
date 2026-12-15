import type { OutfitId } from '../../domain/rewards';
import { AVATAR_SIZE, avatarPaths } from '../stats/LiftArt';

interface SquirrelAvatarProps {
  outfits: OutfitId[];
  /** Width in CSS pixels; the height follows the 24 x 30 grid. */
  size: number;
  className?: string;
}

/** The standing squirrel in its outfits. The background is left to the caller. */
export function SquirrelAvatar({ outfits, size, className }: SquirrelAvatarProps) {
  const { width, height } = AVATAR_SIZE;
  return (
    <svg
      className={className}
      width={size}
      height={(size * height) / width}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    >
      {avatarPaths(outfits).map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}
