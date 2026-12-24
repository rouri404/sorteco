#!/bin/bash
# Junta em folhas os quadros gerados por vivo.py e teclas.py, prontos para public/vivo: folhas.sh <pasta das peças> <pasta das teclas>
set -e
W="$(cd "$(dirname "$0")/../../public/vivo" && pwd)"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
q(){ convert "$1" -quality 88 -define webp:alpha-quality=90 -define webp:method=6 "$W/$2"; }
folha(){ montage "${@:3}" -background none -tile "$1" -geometry +0+0 "$T/x.png"; q "$T/x.png" "$2"; }
cd "$1"
q corpo.png corpo.webp
montage cabeca-?-??.png -background none -tile 13x3 -geometry +0+0 -resize 80% "$T/x.png"; q "$T/x.png" cabeca.webp
folha 7x1 braco.webp braco-?.png
folha 14x6 dado.webp dado-?-??.png
folha 4x4 teclas.webp "$2"/{som-0,som-1,tema-0,tema-1}-?.png
cp pecas.json "$W/"
