# Personnage EFT

Modèle : base et morphs MakeHuman (CC0). Rendu : Blender (`pip install bpy numpy pillow`).

    git clone --depth 1 https://github.com/makehumancommunity/makehuman mh
    mkdir out && R=760 S=48 N=th,eb,se,ue,un,ch,cb,ua,kc python final.py

Produit `out/<point>.png` et `out/<point>.json` (position du point, en % de l'image).
Convertir ensuite en WebP dans `img/eft/` et reporter les positions dans `js/eft-figure.js`
(celle de la main, `kc`, est ajustée à la main).
