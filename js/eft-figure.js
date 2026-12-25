/* =====================================================================
   EFT — sculpture 3D (rendue depuis tools/eft-3d) et points à tapoter.
   Les positions sont projetées depuis l'anatomie du modèle, en % de l'image ;
   le premier point est le principal, le second son symétrique.
   ===================================================================== */
const EFT = {
  points: {"kc": [[38.5, 63]], "eb": [[47.56, 39.44], [57.67, 39.4]], "se": [[38.69, 45.66]], "ue": [[39.85, 56.23], [63.97, 56.09]], "un": [[54.72, 57.5]], "ch": [[53.67, 62.84]], "cb": [[43.79, 67.7], [58.41, 67.53]], "ua": [[26.37, 67.42]], "th": [[49.13, 28.12]]},
  src: k => `img/eft/${k}.webp`,
};
function eftFigure(key) {
  return `<div class="eft-fig"><img src="${EFT.src(key)}" alt="" width="760" height="760">${
    EFT.points[key].map(([x, y], i) => `<span class="eft-dot${i ? ' twin' : ''}" style="left:${x}%;top:${y}%"></span>`).join('')}</div>`;
}
