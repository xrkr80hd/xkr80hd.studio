// Trav's kart sprite sheet: 3 frames side by side (straight, lean left, lean right),
// cut from his art and scaled down to pixel size. Lights = the string-light pixels on each frame.
export const KART = {
  src: '/assets/merry-chrih-muss/kart-sprite.png',
  cell: 28,
  height: 44,
  lights: [[[16, 27], [7, 33], [2, 34], [3, 34], [24, 34], [2, 35], [25, 35], [2, 37], [10, 38], [11, 38], [22, 38], [7, 42], [20, 42], [23, 42], [5, 43], [6, 43], [21, 43], [22, 43]], [[12, 27], [22, 31], [25, 32], [1, 34], [10, 34], [27, 34], [21, 35], [3, 36], [4, 36], [5, 38], [14, 38], [26, 38], [8, 41], [8, 42], [9, 43]], [[9, 26], [15, 27], [2, 31], [5, 31], [2, 32], [0, 34], [17, 34], [26, 34], [7, 36], [21, 38], [1, 40], [3, 40], [19, 41], [18, 42], [16, 43], [18, 43]]],
};

// Trav's crash frames: 0 = spun sideways mid spin-out, 1 = tipped up on two wheels, 2 = dazed with stars.
export const KART_CRASH = {
  src: '/assets/merry-chrih-muss/kart-crash.png',
  cell: 37,
  height: 44,
};
