import { useState } from 'react';
import CategoryIcon from './CategoryIcon';

/**
 * Artwork for a category tile, in order of preference:
 *
 *   1. an image you have supplied in /public/categories/<id>.webp
 *   2. the image the supplier sends on category-tree
 *   3. the drawn icon
 *
 * Your own artwork wins because supplier images are subject to §17.6 — whether
 * Vrijji may use boodmo's images, and on what terms, is still unanswered. Owning
 * the files removes that question and lets the set look consistent, which a
 * mixed bag of supplier art will not.
 *
 * Every level degrades on error rather than leaving a broken frame, so a missing
 * file is invisible to the customer.
 */

const LOCAL_BASE = '/categories/';

export default function CategoryArt({ id, name, image, size = 56 }) {
  // Tracks how far down the chain we have fallen for this tile.
  const [level, setLevel] = useState(0);

  const local = `${LOCAL_BASE}${id}.webp`;
  const src = level === 0 ? local : level === 1 ? image : null;

  // No supplier image either — skip straight to the drawn icon.
  if (level === 1 && !image) {
    return <CategoryIcon id={id} name={name} size={Math.round(size * 0.7)} />;
  }

  if (src) {
    return (
      <img
        className="tile-art"
        src={src}
        alt=""
        loading="lazy"
        width={size}
        height={size}
        onError={() => setLevel((l) => l + 1)}
      />
    );
  }

  return <CategoryIcon id={id} name={name} size={Math.round(size * 0.7)} />;
}
