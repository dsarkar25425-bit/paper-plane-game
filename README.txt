Paper Plane Desert Glide - Full Project Package
==============================================

Contents:
- index.html               : Main HTML entry point
- style.css                : Responsive portrait mobile styling with crisp pixel rendering
- game.js                  : Full game engine, hold-to-glide air physics & curve-calculated obstacles
- assets/
  - concept_preview.png    : Original high-resolution pixel-art concept preview image
  - desert_background.png  : 270x480 banded sky, red-rock mesas & sand dune background
  - ground_tile.png        : 64x48 seamless scrolling desert floor tile
  - cloud.png              : 68x16 pixel cloud sprite
  - paper_plane.png        : 36x24 folded white paper plane sprite
  - cactus_obstacle.png    : 44x180 ribbed saguaro cactus obstacle with desert blossom
  - best_medal.png         : 24x32 gold BEST score ribbon medal
  - tap_hand.png           : 16x22 retro pixel TAP! pointer hand icon

How to Run:
Because browsers restrict loading local PNG images over file:// URLs due to CORS, run a quick local web server inside this folder:
  python3 -m http.server 8000
Then open http://localhost:8000 in your browser.
