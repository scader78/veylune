# VEYLUNE 月影の水鏡　実装ガイド

[起動と操作](README.md) · [ゲーム設計](GAME_DESIGN.md) · [開発環境](ENVIRONMENT.md) · [描画と性能](docs/world.md) · [モデル制作](docs/hero.md)

## 一手の流れを追う

冒険の進行に必要な情報は [`GameState`](src/game/types.ts) に集めている。ゲームの時間を進める入口は [`step(previous, action)`](src/game/turns.ts) で、ブラウザやThree.jsを起動せずに呼び出せる。たとえば地図番号93で南の宝箱を拾い、翠雨の長槍に持ち替える操作をPowerShellから再現できる。

```powershell
@'
import { newGame, step, stats, saveGame, loadGame } from './src/game/index.ts'
const start = newGame(93)
const pickup = step(start, { type: 'move', dx: 0, dy: 1 })
const wear = step(pickup.state, { type: 'equip', slot: 'weapon', index: 1 })
const save = loadGame(saveGame(wear.state))
console.log(start.turn, save.turn, wear.spent, stats(save.player))
'@ | node --input-type=module
```

開始時のターンは0のまま、復元した状態は1ターン目で、持ち替えの `spent` は `false` になる。攻撃10・防御4・射程2・会心10%が装備画面と戦闘の両方に使われる。移動、装備、保存のどの段階で食い違ったかを追うときは、同じ地図番号と手順を固定して比較する。

```text
キーボード・ポインター・タッチ
  └─ input.ts → main.ts
       ├─ メニュー操作 → ui/ で画面を更新
       └─ ゲーム操作 → game/turns.ts の step
            ├─ state  → 進行状態の置き換え、HUD、地図、保存
            ├─ events → 3D演出、効果音、画面上の通知
            └─ spent / reason → 次の入力を受ける時刻、操作エラーの表示
```

[`main.ts`](src/main.ts) の `act` は受け付けた操作ごとに判定を一度だけ行い、`world.sync(state, events)` に結果を渡す。`requestAnimationFrame` は確定した結果に沿って移動・攻撃・水面・音楽を更新する。歩行アニメーションの途中でページを再読み込みしても、保存済みの着地点から再開できる。

## 変更箇所を探す

| 変更したいもの | 担当ファイルと役割 |
| --- | --- |
| 起動・画面遷移 | [index.html](index.html) と [src/main.ts](src/main.ts) がDOMの組み立て、入力モード、メニューの階層、読み込み、勝敗、再挑戦を管理する。 |
| キーとタッチ | [src/input.ts](src/input.ts) が方向、向きだけの変更、長押し、ショートカットを処理する。画面内のボタンは `data-act`、移動ボタンは `data-dir` で操作を渡す。 |
| 判定・データ | [src/game/](src/game/) の [types.ts](src/game/types.ts) がデータ形式、[data.ts](src/game/data.ts) が装備・道具・敵の説明、成長と能力計算、[index.ts](src/game/index.ts) が主な公開関数をまとめる。 |
| 探索画面 | [src/world/](src/world/) が盤面、キャラクター、演出と床座標の取得を担当する。固定の原型と交換装備は [src/hero/](src/hero/index.ts) を通して読み込む。 |
| 日本語UI | [src/ui/](src/ui/) の `title` はタイトル、`hud` は探索情報、`map` はCanvas 2D地図、`panels` は各種メニューと物語、`wardrobe` と `viewer` は試着と鑑賞を担当する。共通CSSは `base.css`、探索のタッチ用調整は `mobile.css` にある。 |
| 音楽と効果音 | [src/audio.ts](src/audio.ts) がユーザー操作後にWeb Audio APIを初期化し、旋律、打撃、足音などを合成する。音楽と効果音の音量を分け、音声APIがない環境では無音で進める。 |
| 保存・復元 | [src/storage.ts](src/storage.ts) がブラウザ保存と一時記憶を、[src/game/save.ts](src/game/save.ts) が冒険データの読み書きと検証を担当する。 |
| 3D制作と配布素材 | [art/](art/) に編集用Blend、[tools/art/](tools/art/) に生成スクリプト、[public/](public/) に配布するモデル、画像、フォントとThree.jsのライセンスがある。 |
| 検証・ビルド | [tests/](tests/) にNode.jsのテストと自動判断、[tools/](tools/) にブラウザ検証と単一HTML化、[.github/workflows/](.github/workflows/) にCI設定がある。 |

## ターンと戦闘

[`step`](src/game/turns.ts) は入力状態を `structuredClone` し、その複製に対して各処理を順に適用する。戻り値の `reason` と `spent` は別々に扱う。

| 操作 | 返す状態 | ターン加算 | 敵の行動 |
| --- | --- | --- | --- |
| 壁へ移動、届かない攻撃、無効な道具、終局後の操作 | 元の状態と理由 | なし | なし |
| 方向転換、所有する装備への変更・解除 | 変更を反映した状態 | なし | なし |
| 移動、攻撃、防御、道具、月縫い | 判定後の状態 | 1 | 主人公の行動後も冒険中なら実行 |
| 階段を降りる | 次階の初期配置に主人公の進行を引き継いだ状態 | 1 | 到着直後はなし |

1. 移動先に敵がいればその敵を攻撃する。通常の攻撃ボタンは射程内で最も近い敵を狙い、同距離なら向いている方向を優先する。移動が成立すると移動前の位置を足跡へ追加し、到着地点の道具や装備を拾う。
2. [combat.ts](src/game/combat.ts) がダメージ、撃破、経験値、戦利品、装備固有の効果と終局を処理する。月縫いは現在地から直近4歩を逆順に辿り、経路上またはそこから一歩で届く敵を一体につき一度だけ斬る。生き残った敵と重ならない最も古い地点へ戻る。
3. 移動・月縫い・階段では視界を再計算する。[enemies.ts](src/game/enemies.ts) の `enemyPhase` は生成順に、行動停止、前の手で予告した攻撃の解決、索敵、新たな予告・攻撃・移動を処理する。追跡に使う距離表を必要になった時点で一度作り、その手の敵同士で共有する。
4. `GameEvent` の `actor` は澪が0。`damage` と `heal` では効果を受けた側を示す。`from`、`path`、`amount` などは演出に必要な情報を運ぶ。ダメージをアニメーション終了時に再度引くと二重計上になる。

### 入力を止める条件

画面の入力先は `mode()` が選ぶ。読み込み中と終局演出中の `busy` を最優先し、続いて装備・鑑賞の `studio`、メニューの `panel`、探索の `run`、タイトルの `home` を判定する。`panels` は開いた順に画面を積み、「戻る」で直前の画面を復元する。装備から道具袋に戻る経路もあるため、新しい操作を加える際はキーボードとボタンの両方で戻り先を確認する。

長押し移動は攻撃、被弾、拾得、敵の予兆、階段到着などで止まる。メニューを開くと長押しを解除し、探索の描画更新を休止する。装備画面では独立したキャンバスだけを更新する。`act` が返す真偽値は長押しを続けられるかを表す。たとえば宝箱を拾ったときは行動が成立しても戻り値は `false` になる。

## 地図の生成と再現

[`generateFloor`](src/game/dungeon.ts) は32ビットの地図番号 `seed` と階数から階専用の乱数状態を作る。戦闘・敵の行動に使う `GameState.rng` と分けているため、前階で異なる行動をしても次の階の初期配置を再現できる。新たに確率判定を加える際は [random.ts](src/game/random.ts) の `roll`、`pick`、`shuffle` に用途に応じた乱数状態を渡す。乱数を消費する順序を変えると、同じ地図番号と操作列で再生しても結果が変わる。

[今宵の地図](src/game/daily.ts) は記録画面を開くときに端末時計を日本時間に換算し、年月日を8桁の地図番号にする。日をまたいでも進行中の冒険はその番号を維持する。[記録画面](src/ui/panels.ts)は直近の勝利履歴を地図番号で絞って当日の最短ターンを計算する。番号を手入力した場合も同じ記録に含む。

| 階 | 盤面 | 生成方法 |
| --- | --- | --- |
| B1F・B2F | 31×21 | 3列2行の区画に6部屋。出発部屋の各辺は7〜9、ほかは5〜9マス。 |
| B3F・B4F | 31×31 | 3列3行の区画に9部屋。深さに応じて敵の数と能力が増える。 |
| B5F | 17×15 | 13×11の広間に4本の柱とボス。柱の間隔と道具の配置に地図番号を使う。 |

通常階は隣接区画をつなぐ候補をシャッフルし、クラスカル法で全室を接続する。閉路も一部採用して迂回路を作る。出発地点から幅優先探索を行い、北側が壁になっている部屋上辺の候補から最も遠い地点を階段に選ぶ。通常階の出発地点の隣には装備、2マス先には薬、3マス先には敵を配置する。B1F・B2Fで「稀」、B3F・B4Fで「神秘」の武器・盾・服が各1回以上出現するよう、2階ごとに装備の出現順を決める。入手済みの品を再び拾うと月雫の薬に換わる。

[board.ts](src/game/board.ts) は左上を `(0, 0)` とし、盤面を `tiles[y][x]` で参照する。床は1、壁は0。斜め移動は進路の両脇も床である場合に許可する。`visible` は現在の視界、`seen` は探索済み領域。周囲5マスと現在の部屋の外周1マスまでを候補にし、壁で遮られていない範囲を記録する。地図と3D表示で宝箱や階段を記憶しながら、視界を外れた敵は隠せる。

[拡大地図](src/ui/map.ts)は月縫いの力が満ちると、探索済みの床で攻撃範囲を示す。経路を作る `threadPath` と各マスの判定を行う `inThread` は実際の戦闘と共通。重なる敵の予兆は赤色を優先して描く。`threadTargets` は視界内の敵だけを数えるため、通路の角を曲がった後などは範囲内にいる敵の総数と一致しない場合がある。

### 地図に出ない敵も斬れる例

地図番号93で[テスト用の自動操作](tests/game-bot.mjs)を87ターン進めると、地下3階で面燈と宵狐が見える。月縫いの範囲に入っているのは隣の面燈と、4歩前のマスで死角にいる灯水母。下の出力は `3 1 [ 3004, 3014 ]` で、地図の対象数は1体、実際にダメージを受けた敵は2体になる。自動操作の経路を変更した場合は、この再現位置も変わるため、[固定配置によるテスト](tests/tactics.test.mjs)を併用する。

```powershell
@'
import { newGame, step } from './src/game/index.ts'
import { threadTargets } from './src/game/combat.ts'
import { chooseAction } from './tests/game-bot.mjs'
let state = newGame(93)
for (let i = 0; i < 120 && state.turn < 87; ++i) state = step(state, chooseAction(state)).state
const result = step(state, { type: 'skill' })
const hits = result.events.filter(e => e.type === 'damage' && e.actor !== 0)
console.log(state.floor, threadTargets(state), hits.map(e => e.actor))
'@ | node --input-type=module
```

## 装備と3Dモデル

装備IDは `slot` と数値 `index` の組。`player.owned` は所有一覧、`player.gear` は現在装備で、`EQUIPMENT[slot][index]` とモデル内の接頭辞を対応させる。既存配列の順番を変えると、古いセーブの装備が別の品に置き換わるため注意する。

| 枠 | 接頭辞の例 | 装着先 | `-1` で外したとき |
| --- | --- | --- | --- |
| 武器 | `weapon_1_` | 右手 `MioHandR` | 素手 |
| 盾 | `shield_2_` | 左手 `MioHandL` | 盾を非表示 |
| 服 | `outfit_0_` | 胴、腰、袖、裾、帯などの関節 | 標準の狩衣を表示し、装備補正を除外 |

[Wardrobe](src/ui/wardrobe.ts) は候補と現在装備を分け、`stats(player, preview)` で差分を表示する。「装備する」「外す」で `equip` を送ると、エンジンが所持状況を検証し、確定した装備を両画面へ反映する。タイトルからの鑑賞では独立した試着状態を使い、冒険の装備と保存データを変更しない。

[Blender生成処理](tools/art/mio.py) は固定の顔・瞳・髪・体型と交換用9点を同じ関節階層に配置する。編集用の [mio.blend](art/mio.blend) と鑑賞用の [mio.glb](public/models/heroine/mio.glb) を生成し、[field.mjs](tools/art/field.mjs) が同じGLBの頂点を選んで探索用の [mio-field.glb](public/models/heroine/mio-field.glb) を作る。両者の部品名、親子関係、装着位置、頂点色、表情の仕組みを保つ。

[createHero](src/hero/index.ts) は用途別にGLTFLoaderの読み込みを共有し、個々のインスタンスには関節と表示状態を複製する。`bindHero` が名前から装備メッシュを分類し、装備を換えると該当グループの表示を切り替える。顔や体の部品は交換対象に含めない。関節の回転と表情のモーフはTypeScriptで制御する。制作手順、部品名、モーションの検査は[モデル制作資料](docs/hero.md)を参照。

## 永続化とエラー時の動作

| localStorageのキー | 保持するもの |
| --- | --- |
| `veylune.run.v1` | 進行中の冒険1件。地形、視界、敵の予兆、足跡、乱数状態、装備、直近48件までのログを含む。 |
| `veylune.settings.v1` | 音量、消音、視点、演出、方向盤、連続移動設定。 |
| `veylune.records.v1` | 勝敗、地図番号、ターン数、階、撃破数、レベル、日時を直近12件まで。最短帰還もこの範囲で計算する。 |

`loadGame` は形式の版、値の範囲、座標の重複、装備の所有などを確認する。地図番号と階から地形を再生成し、床・部屋・階段が一致した場合に視界を再計算する。読めないセーブは新規開始の確認まで残す。終局では冒険の保存枠を空にし、履歴へ結果を追加する。

書き込みに失敗した値はキーごとにページ内で保持する。設定だけ保存できない場合も冒険の読み込みを続けられる。後の書き込みが成功する前に再読み込みやタブを閉じる操作を行うと、未保存分を失う。終了時の保存枠削除にも失敗していた場合は、再読み込み後に古い冒険が残ることがある。別のブラウザ、URLの配信元、単一HTML版との間でデータを同期する仕組みはない。

3D読み込み失敗時は、再試行できるように読み込めなかった原型のキャッシュを破棄する。新しい冒険の保存は3D画面の準備が完了してから行う。モデルの取得途中で失敗した場合は、それまでの保存を残してタイトルに戻れる。

## ビルドと検証

[通常のビルド](vite.config.js) は相対パスを使い、`dist/` 以下をまとめて静的配信できる。単一HTML版では [offline.mjs](tools/offline.mjs) がスクリプトを1つにまとめ、スタイル、フォント、画像、GLB、ライセンス表記を埋め込む。[resources.ts](src/resources.ts) が埋め込み素材を初回利用時にBlob URLへ変換し、同じページ内で使い回す。

| 確かめたいこと | ルートで実行するコマンド |
| --- | --- |
| ルール、到達性、セーブ、装備、GLBの整合 | `npm test` |
| 型検査と静的版の生成 | `npm run build` |
| 配布ビルドでの操作と表示 | ビルド後に `npm run test:browser`。Chrome、Edge、WebKitも含める場合は `npm run test:matrix`。 |
| 単一HTMLをディスクから開く操作 | `npm run offline` の後に `npm run test:offline` |
| 全5階、27組の着替え、再開、勝敗、再挑戦 | `npm run test:playthrough`。既定は専用の開発サーバーで動く。[本番ビルドでの検証方法](docs/logic.md)も参照。 |
| 保存失敗やGLB取得失敗からの復帰 | `npm run test:recovery`。[テスト内容](tools/recovery-test.mjs)を参照。 |
| 3D部分の描画負荷と座標判定 | `npm run test:world`。[計測条件と結果](docs/world.md)を参照。 |

[CI](.github/workflows/check.yml) はNode.jsでのテストと両形式のビルドを検査する。ブラウザ、Blender再生成、画面の目視確認はローカルでも行う。

## 次の機能を追加するとき

- **装備を4種類に増やす**場合は `data.ts` の末尾に追加し、`combat.ts` の効果、`dungeon.ts` の配布、`save.ts` の範囲検証を更新する。`wardrobe.ts` の候補一覧、`bindHero` の接頭辞と対応数、Blender部品を同時に拡張する。両GLBを作り直し、全組み合わせテストの期待件数も更新する。
- **新しい敵を加える**場合は `EnemyKind`、`ENEMIES`、`ENEMY_STATS`、出現候補、`enemyPhase` と [figures.ts](src/world/figures.ts) の造形・高さ・発光色を揃える。予兆の広さを変える場合はセーブの予兆数と距離の上限も確認する。
- **地形規則を変更する**場合は保存互換性を先に決める。以前の地形を照合できる生成処理を残すか、形式の版を上げて移行処理を設ける。固定シードの再現、全床の到達性、階段、装備配布を[生成テスト](tests/game-generation.test.mjs)で再確認する。
- **画像やモデルを追加する**場合は `public/`、読み込み側、単一HTML版の埋め込み一覧、[利用条件](LICENSES.md)を一緒に更新する。配信版とファイル直開き版の両方で取得漏れを調べる。
