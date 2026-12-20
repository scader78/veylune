# 外部ソフトウェアとライセンス

## 完成版のクレジット

| 配布物 | 出典・権利表示 | 同梱先 |
| --- | --- | --- |
| Three.js 0.187.0、GLTFLoaderなど | The three.js authors、MIT | [Three.jsの許諾表示](public/licenses/three.txt) |
| しっぽり明朝、600ウェイト | Copyright 2021 The Shippori Mincho Project Authors、SIL Open Font License 1.1。[Fontsource配布パッケージ5.3.1](https://registry.npmjs.org/@fontsource/shippori-mincho/-/shippori-mincho-5.3.1.tgz) | [字体の許諾表示](public/licenses/shippori-mincho.txt) |

静的サイト版は `dist/licenses/` に両方の全文を置く。単一HTML版の末尾には `third-party-notices` というIDのtemplate要素として同じ表示を埋め込んでいる。配布時はこれらの表示を一緒に残す。フォントはパッケージの分割済みファイルをそのまま使う。単一HTML版ではWOFF2を選択する。

探索用モデルの書き出しにはThree.jsに同梱された [meshoptimizer](https://github.com/zeux/meshoptimizer) のMeshoptSimplifierを使用した。Copyright 2016–2026 Arseny Kapoulkine、MIT。`tools/art/field.mjs` から使用し、ゲーム本体には簡略化後の自作モデルを含める。Blender本体やテスト用ブラウザは同梱しない。

## 本作のために作成した素材

- 月城澪、武器、盾、服は本プロジェクトのBlenderスクリプトで制作した。敵、ダンジョン、水面、灯り、空間演出はThree.jsで生成する。第三者のゲームからのモデルやモーションは使用していない。
- タイトル原画と鑑賞背景は内蔵のOpenAI画像生成ツールで作成した。[原画と最終プロンプトの記録](docs/illustrations.md)を参照。肖像とカットインは原画の一部分をCSSで表示する。ロゴ、操作用アイコン、ゲーム画面の文字は個別に実装した。
- 音楽、足音、武器音、決定音は [Web Audioの生成処理](src/audio.ts) で構成した。音源ファイルや既存楽曲のサンプルは使用していない。

上記は利用した外部要素の記録。リポジトリ全体や本作固有の素材への新たな配布ライセンスは設定していない。

## 2026-12-19　PHASE 0

ゲーム素材は未導入。環境テスト用の立方体と単色PNGは自作の一時データ。npmの実行時依存は [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) のみ。静的配布時には [Three.jsの著作権・許諾表示](licenses/three.LICENSE.txt) を同梱する。

### npmから導入した28パッケージ

各名称のリンクはダウンロード元。導入先はプロジェクト内の `node_modules/<名称>`。ロックファイルを使い `npm ci --ignore-scripts --no-fund --no-audit` で導入した。グローバル環境への変更はない。全件の名称、バージョン、ライセンスを照合し、[環境テスト](ENVIRONMENT.md) で型検査、ビルド、実行を確認した。間接依存ごとの未使用機能は個別に試していない。他OS向けなど未導入の候補は [ロックファイル](package-lock.json) にのみ残っている。

| 名称・取得元 | バージョン | ライセンス | 用途 |
| --- | --- | --- | --- |
| [@dimforge/rapier3d-compat](https://registry.npmjs.org/@dimforge/rapier3d-compat/-/rapier3d-compat-0.12.0.tgz) | 0.12.0 | Apache-2.0 | Three.jsの型定義が参照する物理演算モジュール |
| [@oxc-project/types](https://registry.npmjs.org/@oxc-project/types/-/types-0.163.0.tgz) | 0.163.0 | MIT | Rolldownで参照する構文木の型 |
| [@rolldown/binding-win32-x64-msvc](https://registry.npmjs.org/@rolldown/binding-win32-x64-msvc/-/binding-win32-x64-msvc-1.5.1.tgz) | 1.5.1 | MIT | RolldownのWindows x64実行部 |
| [@rolldown/pluginutils](https://registry.npmjs.org/@rolldown/pluginutils/-/pluginutils-1.1.2.tgz) | 1.1.2 | MIT | ビルド用プラグインの補助 |
| [@tweenjs/tween.js](https://registry.npmjs.org/@tweenjs/tween.js/-/tween.js-23.1.3.tgz) | 23.1.3 | MIT | Three.jsの型定義が参照する補間処理 |
| [@types/stats.js](https://registry.npmjs.org/@types/stats.js/-/stats.js-0.17.4.tgz) | 0.17.4 | MIT | 描画性能モニターの型 |
| [@types/three](https://registry.npmjs.org/@types/three/-/three-0.187.0.tgz) | 0.187.0 | MIT | Three.js本体と拡張の型検査 |
| [@types/webxr](https://registry.npmjs.org/@types/webxr/-/webxr-0.5.24.tgz) | 0.5.24 | MIT | WebXRの型 |
| [@typescript/typescript-win32-x64](https://registry.npmjs.org/@typescript/typescript-win32-x64/-/typescript-win32-x64-7.1.2.tgz) | 7.1.2 | Apache-2.0 | Windows x64版TypeScriptコンパイラ |
| [detect-libc](https://registry.npmjs.org/detect-libc/-/detect-libc-2.1.2.tgz) | 2.1.2 | Apache-2.0 | Lightning CSSの実行環境判定 |
| [fdir](https://registry.npmjs.org/fdir/-/fdir-6.5.0.tgz) | 6.5.0 | MIT | ビルド時のディレクトリ走査 |
| [fflate](https://registry.npmjs.org/fflate/-/fflate-0.8.4.tgz) | 0.8.4 | MIT | Three.jsの型定義が参照する圧縮処理 |
| [lightningcss](https://registry.npmjs.org/lightningcss/-/lightningcss-1.33.0.tgz) | 1.33.0 | MPL-2.0 | ViteのCSS変換処理 |
| [lightningcss-win32-x64-msvc](https://registry.npmjs.org/lightningcss-win32-x64-msvc/-/lightningcss-win32-x64-msvc-1.33.0.tgz) | 1.33.0 | MPL-2.0 | CSS変換処理のWindows x64実行部 |
| [meshoptimizer](https://registry.npmjs.org/meshoptimizer/-/meshoptimizer-1.1.1.tgz) | 1.1.1 | MIT | Three.jsの型定義が参照するメッシュ最適化 |
| [nanoid](https://registry.npmjs.org/nanoid/-/nanoid-3.3.20.tgz) | 3.3.20 | MIT | PostCSSの識別子生成 |
| [napi-windows-process-start-time](https://registry.npmjs.org/napi-windows-process-start-time/-/napi-windows-process-start-time-0.1.0.tgz) | 0.1.0 | MIT | ViteによるWindowsプロセスの情報取得 |
| [picocolors](https://registry.npmjs.org/picocolors/-/picocolors-1.1.1.tgz) | 1.1.1 | ISC | ビルド時の端末表示 |
| [picomatch](https://registry.npmjs.org/picomatch/-/picomatch-4.0.7.tgz) | 4.0.7 | MIT | ファイル名パターンの照合 |
| [playwright](https://registry.npmjs.org/playwright/-/playwright-1.65.0.tgz) | 1.65.0 | Apache-2.0 | ブラウザ自動テスト |
| [playwright-core](https://registry.npmjs.org/playwright-core/-/playwright-core-1.65.0.tgz) | 1.65.0 | Apache-2.0 | ブラウザ接続、入力、画面取得 |
| [postcss](https://registry.npmjs.org/postcss/-/postcss-8.5.35.tgz) | 8.5.35 | MIT | スタイルシートの処理 |
| [rolldown](https://registry.npmjs.org/rolldown/-/rolldown-1.5.1.tgz) | 1.5.1 | MIT | Viteのバンドル処理 |
| [source-map-js](https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz) | 1.3.0 | BSD-3-Clause | PostCSSのソースマップ処理 |
| [three](https://registry.npmjs.org/three/-/three-0.187.0.tgz) | 0.187.0 | MIT | 3D描画、GLB読込 |
| [tinyglobby](https://registry.npmjs.org/tinyglobby/-/tinyglobby-0.2.17.tgz) | 0.2.17 | MIT | ビルド対象ファイルの探索 |
| [typescript](https://registry.npmjs.org/typescript/-/typescript-7.1.2.tgz) | 7.1.2 | Apache-2.0 | 静的型検査 |
| [vite](https://registry.npmjs.org/vite/-/vite-8.4.4.tgz) | 8.4.4 | MIT | 開発・検証用サーバーと静的ビルド |

直接導入の5件とテスト結果は [開発報告書](DEVELOPMENT_REPORT.md) を参照。開発支援用のパッケージには、各パッケージのライセンスや同梱する第三者コードの表示が適用される。主な参照先は [Vite](https://github.com/vitejs/vite/blob/main/LICENSE)、[TypeScript](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt)、[Playwright](https://github.com/microsoft/playwright/blob/main/LICENSE)、[DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/LICENSE) 。

### テスト用ブラウザ

[Playwright公式配布のWebKit 27.2](https://cdn.playwright.dev/dbazure/download/playwright/builds/webkit/2388/webkit-win64.zip)（リビジョン2388）を追加した。WebKitには [LGPL、BSD等のライセンス](https://webkit.org/licensing-webkit/) が適用される。導入方法・ユーザーキャッシュの場所は [開発報告書](DEVELOPMENT_REPORT.md) に記載。ブラウザ本体をプロジェクトに同梱していない。Chrome、Edge、Chromium、Blender、Node.js、npm、Python、Git、Git LFS、GitHub CLIは既存環境のものを利用した。
