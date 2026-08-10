Category artwork
================

Drop files here named after the category id, as WebP:

    /public/categories/4328.webp      -> Filters
    /public/categories/3713.webp      -> Brake
    /public/categories/3403.webp      -> Maintenance Service Parts

The id is the number in the URL when you open a category
(/parts?category=4328), and it is also shown in the admin Serviceability and
catalogue views.

SPEC
  shape       square, 1:1
  size        240 x 240 px   (displays at 84px, so this covers 2x screens)
  format      WebP, quality 80. PNG works but is 4-6x larger.
  weight      under 20 KB each
  background  white or transparent
  subject     centred, with roughly 10% clear margin on all sides

WHY SQUARE
  The tile figure is a square chip. A wide image letterboxes inside it and the
  set stops looking aligned, which is the main thing that makes a category grid
  feel considered.

CONSISTENCY MATTERS MORE THAN POLISH
  Same line weight, same palette, same optical size across all of them. One
  illustration in a different style is more noticeable than all of them being
  simple.

FALLBACK
  Missing file -> the supplier's own category image -> the drawn icon.
  Nothing breaks if you only make a few, so start with the eight categories that
  appear on the homepage.
