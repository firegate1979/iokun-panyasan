import { castName, PHOTO_NAME, type ChibiId } from '../characters';
import { FaceArt, PhotoBadge } from './art';

/** A friend key: a cast id ('bear', 'robot', ...) or 'photo:<object url>'. */
export type FriendKey = string;

export const isPhoto = (k: FriendKey) => k.startsWith('photo:');
export const friendName = (k: FriendKey) => (isPhoto(k) ? PHOTO_NAME : castName(k as ChibiId));

export function Friend({ k, size, className = '' }: { k: FriendKey; size: number; className?: string }) {
  return (
    <span className={`friend ${className}`} style={{ ['--sz' as string]: `${size}px` }} data-friend={isPhoto(k) ? 'photo' : k}>
      {isPhoto(k) ? <PhotoBadge url={k.slice(6)} /> : <FaceArt id={k as ChibiId | 'robot'} />}
    </span>
  );
}
