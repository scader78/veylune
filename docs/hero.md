# 月城 澪の造形と装備の制作手順

**月城 澪（つきしろ みお）** は25歳の日本人女性。歩いた道を月の糸に変える「縫い手」で、十五年前に消えた妹の鈴を捜し、水底の月宮へ降りる。髪を揺らしながら一歩ずつ道を刻む立ち姿と、その道を一気にたどり直す「月縫い」の大きな身のひねりに、慎重さと決断の速さを持たせた。

## ゲーム内で見る

タイトルの「澪の装い」で、未入手の装備を含む全27通りを試着できる。横にドラッグして背中や横顔を確認し、「拡大」で顔に寄る。武器の「試し斬り」、盾の「防御」、服の「決め姿」では、腕や手首の動きと表情も確認できる。「初期装備」で3枠と視点を戻せる。鑑賞中の変更は冒険に持ち込まない。

探索中は `C` または「装備」で入手済みの品を試す。候補を選ぶと3D表示と能力差が変わり、「装備する」で確定する。変更はターンを消費しない。[実際のブラウザ画面](../screenshots/)と、[タイトルイラストと背景の制作記録](illustrations.md)を分けて保存した。

## どの装備でも残す特徴

- **髪**　藍黒のショートボブ。襟足を短くまとめ、左右の毛先が顎を包む。見下ろしたときに頭頂の分け目と毛束が読めるよう、頭に沿う下地の上に太さの違う房を重ねた。左のこめかみには金の三日月、真珠と朱の房を留めた。
- **顔**　青緑の虹彩の下側に明るい色を入れ、目尻の長いまつ毛と暖色の頬で表情を作る。防御時は眉と口元を引き締め、勝利時は少し首を傾けて笑う。衣装ごとに目や肌の色は変わらない。
- **身体**　頭部、胴、腕、指、脚、濃色の脚衣とブーツは全装備で共通。立ち姿の肩から襟元への線、帯の位置、武器を握る指の形が衣装の基準になる。着替えではこの部分の形状、材質、拡大率を変更しない。

## 9点の対応表

[編集用のBlenderファイル](../art/mio.blend)にベースと全装備を収録した。アウトライナーの `00  Mio / Base` は表示したまま、武器の10番台、盾の20番台、服の30番台から一つずつ表示するとゲーム内の組み合わせを再現できる。起動時は `10`、`20`、`30` が見える。ビューポート表示とレンダー表示の切り替えは別々に行う。

| Blenderのコレクション | 装備名 | 造形上の目印 | 戦闘上の特徴 |
| --- | --- | --- | --- |
| `10  Weapon_0` | 朧切 | 細い反り刃、丸い鍔、朱の房 | 会心時に月の力を追加で2得る |
| `11  Weapon_1` | 翠雨の長槍 | 金の枝刃が包む青緑の穂先 | 直線2マスの貫通攻撃 |
| `12  Weapon_2` | 月墜の大剣 | 幅広の紫銀の刃と根元の三日月 | 周囲の他の敵も半分の威力で斬る |
| `20  Shield_0` | 宵の丸盾 | 紺の円盤、同心円の金縁、紅玉 | 防御して攻撃を受けると月の力を1得る |
| `21  Shield_1` | 若葉の盾 | 葉の輪郭と枝分かれする金の葉脈 | 隣接攻撃に3ダメージを返す |
| `22  Shield_2` | 白金の御盾 | 白い大盾、紫の石と金の輪 | 予兆攻撃の被害を半減 |
| `30  Outfit_0` | 宵の狩衣 | 藍の地、銀杏の刺繍、朱の帯 | 会心率を5ポイント加算 |
| `31  Outfit_1` | 翡翠の羽織 | 翠の肩掛け、柳の刺繍、左右に流れる裾 | 撃破ごとにHPを2回復 |
| `32  Outfit_2` | 月白の礼装 | 高い襟、重ねた肩当て、四弁の花と長い後ろ裾 | 月縫いを放つとHPを8回復 |

能力値と説明は [`EQUIPMENT`](../src/game/data.ts)、所持と装着の判定は [`step`](../src/game/turns.ts) に集約した。`player.gear` の `weapon`、`shield`、`outfit` がそれぞれ配列の添字を持つ。`-1` は解除。武器と盾は手元から消え、服を外した場合だけ表示用に標準の狩衣を使う。計算上は `-1` のままで、狩衣の補正も付かない。

## 共通のリグと素材

[`mio.py`](../tools/art/mio.py) が人体と19個の関節を作る。Blenderのエンプティを親子でつなぎ、各メッシュを対応する関節の子にしている。`R` と `L` は澪本人から見た右と左を表す。

```text
MioHip
├─ MioCore
│  ├─ MioHead
│  │  ├─ MioBobR / MioBobL
│  │  └─ MioEyeR / MioEyeL
│  └─ MioArmR/L → MioElbowR/L → MioHandR/L
├─ MioThighR/L → MioKneeR/L
├─ MioSkirt
└─ MioTie
```

- [`portrait.py`](../tools/art/portrait.py) が輪郭、目、眉、口、[`bob.py`](../tools/art/bob.py) が髪と髪飾りを担当する。
- [`arsenal.py`](../tools/art/arsenal.py) で武器の柄を `MioHandR` に、盾の把手を `MioHandL` に合わせる。握りの位置や刃の向きを変更する際は [`bladeAxes` と `shieldAxis`](../src/hero/index.ts) も確認する。攻撃と防御の間は親関節の回転を考慮して手首の向きを補正する。
- [`kimono.py`](../tools/art/kimono.py) の胸郭の断面 `CHEST` は胴と襟に共通。[`wardrobe.py`](../tools/art/wardrobe.py) が帯、裾、結び目と垂れを作り、[`brocade.py`](../tools/art/brocade.py) が布面に沿って縁と刺繍を付ける。衣装1着は胴、腰、裾、背の結び、左右の上腕と前腕の計8メッシュ。
- [`forge.py`](../tools/art/forge.py) の作図単位はメートル。正面から見て右が `+X`、上が `+Y`、手前が `+Z`。Blenderへは `(x, -z, y)` として格納し、GLB書き出し時にY軸を上へ戻す。原点は足元、初期姿勢の固定部分は靴底から髪の上端まで約1.803モデル単位。探索用の一律拡大は [`Actors`](../src/world/actors.ts) が担当する。
- 色は頂点の `Pigment` 属性からPrincipled BSDFのベースカラーへ渡す。材質は `Mio_porcelain`、`Mio_hair`、`Mio_metal`、`Mio_silk`、`Mio_satin` の5種類。刺繍や瞳の模様も形状と頂点色で表現しているため、モデル用の外部テクスチャは不要。

## ゲーム側の読み込みと動作

[`createHero` と `bindHero`](../src/hero/index.ts) がThree.jsの `GLTFLoader` で読み込み、関節と装備の名前を引く。`weapon_0_HandR_metal` のように、メッシュ名の先頭は `スロット_番号_` にする。`equip` が全番号を検査してから、各枠で該当するメッシュ群だけを表示する。鑑賞と探索は同一の装備番号、関節名、材質名、変形名を使い、それぞれ独立したポーズを持つ。読み込み結果は詳細度ごとに再利用し、最後の利用者が破棄された時点で解放する。

| 動作 | ゲーム内の表現 |
| --- | --- |
| `idle` / `walk` | 呼吸と重心移動、瞬き、左右の歩幅に合わせた髪と帯の揺れ |
| `attack` / `skill` | 刀と大剣の振り、槍の正面への突き、月縫いのひねり |
| `guard` / `hurt` / `use` | 盾を前へ構える、のけぞる、目を閉じて左腕を上げる |
| `victory` / `defeat` | 微笑んで武器を掲げる、目を閉じて膝を折る |

GLBには関節階層と、瞬き `Blink`、微笑み `Smile`、集中 `Focus`、膝を曲げるときの裾の調整 `Bend` を保存した。時間変化は `Hero.update(dt)` が秒単位で計算する。Blenderのタイムラインには動作クリップを焼き込んでいない。独立した走行動作、布の物理衝突、全身のスキニングは未実装。細かい飾りや袖の接触は、変更後に横と背面からも確認する。

## 再生成する

ゲームを遊ぶだけなら書き出し済みファイルを使える。制作時の環境は [環境記録](../ENVIRONMENT.md) を参照。以下はプロジェクトのルートからPowerShellで実行する。依存関係が未導入の作業コピーでは先に `npm ci --ignore-scripts` を実行する。

**手作業の変更を残す場合は、先に別名で保存する。** 手順Aは `art/mio.blend` と鑑賞用GLBを再生成する。手順Bは編集済みの `art/mio.blend` を読み、鑑賞用GLBだけを再生成する。どちらか一方を選ぶ。

```powershell
$blender = if ($env:BLENDER_PATH) {
  $env:BLENDER_PATH
} elseif (Get-Command blender -ErrorAction SilentlyContinue) {
  (Get-Command blender).Source
} else {
  'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
}
```

**A　生成用Pythonを編集した場合**

```powershell
& $blender --background --factory-startup --python-exit-code 1 --python tools/art/mio.py
if ($LASTEXITCODE) { throw 'Blender failed' }
```

`forge.py` は空のシーンから作るため、別の編集作業中のBlenderコンソールでは実行しない。

**B　保存したBlenderファイルを直接編集した場合**

```powershell
$expr = "import bpy; bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/models/heroine/mio.glb'), export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_morph=True, export_morph_normal=False, export_animations=False, export_extras=True)"
& $blender --background --factory-startup --disable-autoexec art/mio.blend --python-exit-code 1 --python-expr $expr
if ($LASTEXITCODE) { throw 'Blender failed' }
```

非表示の着替え候補も書き出す。Blenderの画面でエクスポートする場合は、選択物や表示中のオブジェクトだけに絞るオプションを切る。手作業で調整した形状はPython側にも反映しておくと、次回の手順Aで再現できる。

**A・B共通　探索用GLBの更新と検証**

```powershell
node tools/art/field.mjs
if ($LASTEXITCODE) { throw 'Field model failed' }
node --test tests/hero-model.test.mjs
if ($LASTEXITCODE) { throw 'Hero tests failed' }
npm run build
if ($LASTEXITCODE) { throw 'Web build failed' }
npm run offline
if ($LASTEXITCODE) { throw 'Offline build failed' }
```

[`field.mjs`](../tools/art/field.mjs) がThree.js同梱の `MeshoptSimplifier` で三角形を減らし、使う頂点の位置・法線・色・変形量を元のGLBから転記する。現在の処理対象は単一バッファ内の密に配置された索引付き三角形。画像、スキン、動作クリップ、別の頂点属性形式などを追加するときは、この変換処理も更新する。`npm run build` は静的サイト版、`npm run offline` は単一HTML版に新しいモデルを反映する。

## 実測と検証範囲

| 出力 | 容量 | 初期装備の三角形数 | 全27組の三角形数の範囲 |
| --- | ---: | ---: | ---: |
| [鑑賞用 mio.glb](../public/models/heroine/mio.glb) | 4,401,756 B | 95,936 | 92,854～98,568 |
| [探索用 mio-field.glb](../public/models/heroine/mio-field.glb) | 1,549,236 B | 29,248 | 28,135～30,059 |

三角形数はThree.jsで各組み合わせの可視メッシュ31個を集計した値。全候補を同時に格納した鑑賞用GLBには、固定21メッシュと着替え用30メッシュが入っている。

- Blender 5.3.0で別フォルダーに手順Aを実行し、鑑賞用・探索用GLBが両方とも保存済みのファイルとバイト単位で一致した。同じ環境で手順Bからも同じ鑑賞用GLBを再出力できた。Blender自体のバージョンが変わった場合のバイト一致は未検証。
- [モデルの自動テスト](../tests/hero-model.test.mjs) は6件合格。全27組の固定部分の形状・材質の参照、姿勢、変形値、装備の接続先を照合し、解除や不正番号、複数インスタンス、軽量版の再生成、刃先と盾の向きを検査した。把手は指を含む境界ボックスとの接触を調べるため、全角度・全動作での細かな貫通の有無までは判定できない。
- [ブラウザ通しテスト](../tools/playthrough.mjs) では地図番号93の探索で9点を入手後、すべて外してから全27組を装着。能力値、名称、保存状態、再開、階層移動、勝利までを確認した。全組の自動照合と、代表例の画像を目視する検証を併用した。
