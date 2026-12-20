# プレイ画面と装備比較

ここにある23枚は、配布用ビルドをChromiumで動かし、Playwrightで保存した画面です。イラストを表示するタイトルや必殺技のカットインも含めて、画面全体を撮影しました。[原画ファイルと生成記録](../docs/illustrations.md)は別に収録しています。

## タイトルから探索へ

![タイトル](01-title.jpg)

[第一層の物語](09-chapter.jpg) ・ [地下1階の探索](09-dungeon.jpg) ・ [道具袋](11-bag.jpg) ・ [入手した長槍の試着と能力差](10-equipment.jpg)

## 月城澪の3Dモデル

同じカメラから、初期装備と一部位だけを変更した姿を比較できます。呼吸やまばたきにより微小な姿勢の差があります。

| 初期装備 | 武器を月墜の大剣へ |
| --- | --- |
| ![朧切、宵の丸盾、宵の狩衣の全身](02-initial.jpg) | ![武器のみ変更](04-weapon.jpg) |
| **盾を白金の御盾へ** | **服を月白の礼装へ** |
| ![盾のみ変更](05-shield.jpg) | ![衣装のみ変更](06-outfit.jpg) |

[顔と髪飾りのアップ](03-face.jpg) ・ [長槍と礼装の組み合わせ](07-ceremony.jpg) ・ [探索中に全27通りを着替えた後の装備](all-upgrades.png)

## 戦闘と結末

![月蝕の主が十字の攻撃を予告する場面](boss.png)

[槍での戦闘](strike.png) ・ [地図に表示した月縫いの範囲](11-range.jpg) ・ [月縫いの発動](12-weave.jpg)

<details>
<summary>結末を表示する</summary>

地図番号93の[帰還画面](victory.png)と、同じ地図に再挑戦した[敗北画面](defeat.png)です。このルートは [通しテスト](../tools/playthrough.mjs) から再現できます。

</details>

## タッチ画面

Chromiumでタッチ操作を有効にしたエミュレーションです。iPhone実機の写真は含みません。

| タイトル | 探索 | 装備 |
| --- | --- | --- |
| ![タイトル縦](touch-01-title.jpg) | ![探索縦](touch-09-dungeon.jpg) | ![装備縦](touch-10-equipment.jpg) |

[横向きの探索](touch-14-landscape.jpg) ・ [横向きの装備](touch-15-landscape-equipment.jpg)

## 再撮影

`npm run build` の後に `npm run test:browser` を実行すると、PCとタッチの手順を `.cache/browser/` に保存します。`npm run test:playthrough` は `.cache/playthrough/` に戦闘と結末を保存します。配信用ビルドで通しテストを行う手順は[進行の検証](../docs/logic.md)にあります。
