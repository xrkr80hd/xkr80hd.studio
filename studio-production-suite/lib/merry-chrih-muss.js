// Merry Chrih-Muss page settings. Files live in public/assets/merry-chrih-muss/.
// To swap in Trav's art later, drop the file in that folder and set the path here.
export const MERRY = {
  title: 'Merry Chrih-Muss',
  artist: 'XRKR80HD',
  audioSrc: '/assets/merry-chrih-muss/merry-chrih-muss.mp3',
  downloadName: 'Merry-Chrih-Muss - XRKR80HD.mp3',
  // Animated lit-up title that hangs above the player (.webm/.mp4 or .gif/.png/.webp). null = built-in placeholder.
  // Trav's end-card title as a cut-out still (the finished title).
  titleArt: '/assets/merry-chrih-muss/title-still.webp',
  // The same title as a video with a black background; the page takes the black out as it plays. The still above shows until it plays, and stays if it can't.
  titleKeyVideo: '/assets/merry-chrih-muss/title-endcard-key.mp4',
  // Player skin: a wide image with the center screen cut out (transparent), like XRKR Radio's skin.
  // The track readout is drawn inside skinWindow (percent insets from each edge of the image).
  // Trav's candy canes on each side of the download button, and the button plate the words sit on. null = built-in drawn ones.
  candyCanes: { left: '/assets/merry-chrih-muss/cane-left.webp', right: '/assets/merry-chrih-muss/cane-right.webp' },
  downloadPlate: '/assets/merry-chrih-muss/download-plate.webp',
  playerSkin: '/assets/merry-chrih-muss/merry-radio-skin.webp',
  skinWindow: { left: '18.6%', right: '18.7%', top: '30.9%', bottom: '27.2%' },
  // Trav's pixel sprite for the screen scene (transparent PNG, seen from behind). null = built-in placeholder.
  driverSprite: null,
  // Far view down the street (sky, horizon, far houses) behind the road; slides a little on curves. null = built-in sky and hills.
  backdrop: null,
  // Trav's road loops behind the kart. They take turns during the song; on the hazard road the crashes are ice spin-outs.
  // Empty list = the built-in pixel road.
  roads: [
    { src: '/assets/merry-chrih-muss/road-snowy.mp4', poster: '/assets/merry-chrih-muss/road-snowy.jpg', hazard: false },
    { src: '/assets/merry-chrih-muss/road-hazard.mp4', poster: '/assets/merry-chrih-muss/road-hazard.jpg', hazard: true },
  ],
  // Music video (.mp4). null = "video coming soon" slot.
  videoSrc: '/assets/merry-chrih-muss/music-video.mp4',
  videoPoster: '/assets/merry-chrih-muss/music-video-cover.jpg',
};
