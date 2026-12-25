/* =====================================================================
   EFT — planche anatomique (visage, buste, main), dessinée au trait.
   Une moitié est tracée puis reflétée : symétrie parfaite.
   eftFigure(key) -> SVG cadré sur le point actif.
   ===================================================================== */
const eftFigure = (() => {
  const CX = 200;
  // [x, y, zoom, bilatéral] — repère 400 × 540
  const POINTS = {
    th: [200,  38, 1.35, false], // sommet du crâne
    eb: [186, 141, 1.9,  true],  // naissance du sourcil, près du nez
    se: [138, 158, 1.9,  true],  // os au coin externe de l'œil
    ue: [168, 180, 1.9,  true],  // os sous la pupille
    un: [200, 214, 1.9,  false], // entre nez et lèvre supérieure
    ch: [200, 246, 1.9,  false], // creux entre lèvre inférieure et menton
    cb: [178, 374, 1.35, true],  // sous la clavicule, près du sternum
    ua: [ 98, 484, 1.1,  true],  // flanc, ~10 cm sous l'aisselle
  };

  // moitié gauche (reflétée pour la droite)
  const HALF = `
    <path class="ef-skin" d="M200 326 L165 326 C163 342 146 350 118 357 C82 365 58 378 48 410 C40 436 36 486 33 548 L70 548 C74 506 80 470 88 442 C93 470 96 508 95 548 L200 548 Z"/>
    <path class="ef-skin" d="M200 248 L160 238 C163 262 165 296 164 330 C176 344 190 350 200 351 Z"/>
    <path class="ef-shade" d="M160 238 C163 256 164.500 274 164.500 290 C176 292 190 286 200 277 L200 262 Z"/>
    <path class="ef-l" d="M161.500 243 C164 268 165.500 300 164.500 324 C163 342 146 350 118 357 C82 365 58 378 48 410 C40 436 36 486 33 548"/>
    <path class="ef-l" d="M88 440 C82 468 75 506 71 548 M88 440 C93 468 96 508 95 548"/>
    <path class="ef-s" d="M193 360 C182 352 160 353 138 357 C124 359.500 112 359 101 363"/>
    <path class="ef-f" d="M171 296 C176 318 184 338 193 356"/>
    <path class="ef-f" d="M100 446 C116 462 140 468 164 460"/>
    <path class="ef-skin" d="M127 150 C117 143 112 152 115 166 C117 180 122 194 130 193 Z"/>
    <path class="ef-l" d="M127 151 C117 143 112 152 115 166 C117 180 122 194 131 192"/>
    <path class="ef-f" d="M125 157 C119 154 118 162 121 171 C122 178 125 182 127 181"/>
    <path class="ef-skin" d="M200 40 C152 40 126 76 126 124 C126 150 128 176 134 200 C140 226 160 250 178 262 C186 267 193 269 200 269 Z"/>
    <path class="ef-l" d="M126 122 C126 150 128 176 134 200 C140 226 160 250 178 262 C186 267 193 269 200.300 269"/>
    <path class="ef-hair" d="M200 36 C148 36 120 72 121 122 C121 134 123 144 126 152 C127 130 132 110 146 97 C160 85 182 80 200 80 Z"/>
    <path class="ef-hl" d="M200 46 C166 48 136 72 129 118 M200 57 C172 59 146 78 135 108 M200 68 C180 69 160 78 147 92"/>
    <path class="ef-brow" d="M186 138 C177 133.500 165 131.500 155 133 C148.500 134.200 143.500 138 140 143.500 C147 139 155 137.600 163 137.800 C171 138 179 139.500 186 141.500 Z"/>
    <path class="ef-lid" d="M144 160 C151 150 173 149 184 163 C176 170.500 154 171 144 160 Z"/>
    <path class="ef-lash" d="M144 160 C153 171 175 171 184 162.500"/>
    <path class="ef-lash thin" d="M147.500 163.500 L143.500 166.500 M152.500 166.300 L149.500 170.300 M159 168 L157.500 172.500 M166 168.400 L166.500 172.800 M173 167.300 L175 171.300"/>
    <path class="ef-f" d="M146 154.500 C153 147.500 170 146.500 181 156"/>
    <path class="ef-f" d="M189 150 C191.500 164 191 178 188 190"/>
    <path class="ef-s" d="M187.500 193 C183 195 182.500 202 187 204 C190 205 192.500 203.500 194 204.500 C196 206.500 198 207 200 207"/>
    <path class="ef-lip" d="M200 223 C196.500 220.500 193.500 220.300 190.500 221.500 C184.500 224 180 227 175.500 229.500 C183 229 192 230 200 230.300 Z"/>
    <path class="ef-lip2" d="M175.500 229.500 C183 229.300 192 230.300 200 230.500 L200 238.500 C190 238.500 181 235 175.500 229.500 Z"/>
    <path class="ef-s" d="M173.500 229 C182 229.500 192 230.200 200 230.300"/>
    <path class="ef-f" d="M190 247.500 C194 245.500 197 245 200 245"/>
    <path class="ef-cheek" d="M134 178 C142 192 150 212 164 226 C150 220 138 204 134 178 Z"/>`;

  // main gauche, vue côté paume, doigts joints ; le tranchant est à gauche
  const HAND = `
    <path class="ef-skin" d="M128 548 C130 500 126 470 120 440 C112 404 106 368 106 334 C106 300 107 268 109 246 C110 230 132 230 134 246 L137 300 L139 206 C140 188 164 188 165 206 L166 292 L170 178 C171 159 196 159 197 178 L197 292 L203 196 C205 178 229 179 229 198 L226 312 C226 326 230 336 238 330 C250 316 258 298 270 286 C284 274 300 286 293 302 C280 334 264 372 246 404 C236 422 232 446 232 474 C232 500 234 524 236 548 Z"/>
    <path class="ef-l" d="M128 548 C130 500 126 470 120 440 C112 404 106 368 106 334 C106 300 107 268 109 246 C110 230 132 230 134 246 L137 300 L139 206 C140 188 164 188 165 206 L166 292 L170 178 C171 159 196 159 197 178 L197 292 L203 196 C205 178 229 179 229 198 L226 312 C226 326 230 336 238 330 C250 316 258 298 270 286 C284 274 300 286 293 302 C280 334 264 372 246 404 C236 422 232 446 232 474 C232 500 234 524 236 548"/>
    <path class="ef-f" d="M137 300 L138 316 M166 292 L167 312 M197 292 L198 312"/>
    <path class="ef-f" d="M112 272 C119 275 128 275 135 272 M110 300 C118 303 128 303 136 300 M141 240 C149 243 158 243 165 240 M140 276 C148 279 158 279 165 276 M171 216 C179 219 189 219 196 216 M169 256 C178 259 189 259 197 256 M205 232 C212 235 221 235 227 232 M202 268 C210 271 220 271 226 268"/>
    <path class="ef-s" d="M112 356 C142 368 178 358 204 330"/>
    <path class="ef-s" d="M124 392 C156 392 190 378 226 344"/>
    <path class="ef-s" d="M226 344 C200 372 186 414 188 456"/>
    <path class="ef-f" d="M126 470 C156 482 200 482 231 470 M127 480 C158 491 202 491 231 480"/>`;

  const mirror = x => 2 * CX - x;
  const mark = (x, y, k, main) => `
    <g transform="translate(${x} ${y}) scale(${(1 / k).toFixed(3)})" class="ef-mark${main ? '' : ' twin'}">
      ${main ? '<circle class="ef-wave" r="13"/><circle class="ef-wave w2" r="13"/>' : ''}
      <circle class="ef-ring" r="13"/><circle class="ef-core" r="6.500"/>
    </g>`;

  return function (key) {
    if (key === 'kc') {
      // tout le tranchant : de la base de l'auriculaire au poignet
      return `<svg class="eft-figure" viewBox="60 146 280 350" role="img" aria-label="Tranche de la main">
        ${HAND}
        <path class="ef-zone" d="M107 344 C109 376 114 408 121 440"/>
        ${mark(112, 392, 1.25, true)}
      </svg>`;
    }
    const p = POINTS[key] || POINTS.th, [x, y, z, both] = p;
    // cadrage : centré sur l'axe du corps, borné pour rester dans la planche
    const w = 400 / z, h = w * 1.02;
    const top = Math.max(2, Math.min(540 - h, y - h * (key === 'th' ? .16 : .5)));
    const dots = Object.entries(POINTS).filter(([k]) => k !== key).map(([, q]) =>
      `<circle class="ef-dot" cx="${q[0]}" cy="${q[1]}" r="2.600"/>${q[3] ? `<circle class="ef-dot" cx="${mirror(q[0])}" cy="${q[1]}" r="2.600"/>` : ''}`).join('');
    return `<svg class="eft-figure" viewBox="${(CX - w / 2).toFixed(1)} ${top.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img">
      ${HALF}<g transform="translate(399.3 0) scale(-1 1)">${HALF}</g>
      <path class="ef-f" d="M200 384 L200 440"/>
      ${dots}
      ${both ? mark(mirror(x), y, z, false) : ''}${mark(x, y, z, true)}
    </svg>`;
  };
})();
