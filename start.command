#!/bin/bash
# このファイルがあるフォルダーに移動する(ダブルクリックでも、正しい場所で動かすため)
cd "$(dirname "$0")"
# 初回だけ、必要な部品を入れる(2回目からは省略して早く起動するため)
[ -d node_modules ] || npm install
# アプリを起動する
npm start
