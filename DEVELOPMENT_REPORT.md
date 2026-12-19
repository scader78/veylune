# 開発報告書

## 2026年12月19日　PHASE 0

**PHASE 0完了。** 指示書v3.0受領後、環境準備のみを実施した。取り消された開発開始指示は計測に含めていない。PHASE 1の開始・終了時刻は未設定で、60分の開発時間は未使用。

### 導入履歴

npmパッケージは[公式レジストリ](https://registry.npmjs.org/)から取得した。登録名、配布元、ライセンス、Node.jsの対応範囲を確認し、バージョンを固定した。ロックファイルだけを先に生成して全74エントリの配布元とSHA-512整合性情報を確認し、`npm ci --ignore-scripts --no-fund --no-audit` でWindows x64向けの28パッケージを導入した。すべてプロジェクトの `node_modules/<パッケージ名>` 直下にある。OS別の候補を重複計上していない。

| 名称 | バージョン | 導入目的 | ライセンス | 動作確認 |
| --- | --- | --- | --- | --- |
| [three](https://www.npmjs.com/package/three/v/0.187.0) | 0.187.0 | WebGL 2描画、GLTFLoader | MIT | テクスチャ付きGLBを5環境で描画 |
| [@types/three](https://www.npmjs.com/package/@types/three/v/0.187.0) | 0.187.0 | Three.jsとローダーの型定義 | MIT | 厳格な型検査が成功 |
| [typescript](https://www.npmjs.com/package/typescript/v/7.1.2) | 7.1.2 | コンパイル時の検査 | Apache-2.0 | tsc起動と検証用コードの型検査に成功 |
| [vite](https://www.npmjs.com/package/vite/v/8.4.4) | 8.4.4 | 開発サーバー、静的ビルド | MIT | 開発用HTTP配信、ビルド、プレビューに成功 |
| [playwright](https://www.npmjs.com/package/playwright/v/1.65.0) | 1.65.0 | ブラウザ自動操作 | Apache-2.0 | 既存グローバル版と同じ版をローカルに固定し、Chromiumを再利用。マウスとタッチ入力、スクリーンショットに成功 |
| [WebKit for Playwright](https://cdn.playwright.dev/dbazure/download/playwright/builds/webkit/2388/webkit-win64.zip) | 27.2 / 2388 | iOS向けの描画・入力に近い環境で確認 | LGPL・BSD等 | 起動、タッチ、縦横、3D描画、PNG保存に成功。音声APIは利用不可 |

WebKitは `PLAYWRIGHT_SKIP_BROWSER_GC=1` を導入プロセス内だけで指定し、`node node_modules/playwright/cli.js install webkit` を実行した。導入先は既存のユーザー別キャッシュ `%LOCALAPPDATA%\ms-playwright\webkit-2388`。同じキャッシュのChromium、FFmpeg、Winlddは再取得せず共有した。起動時に新規ログイン不要。システム設定、既存のグローバルパッケージ、Gitのユーザー設定、電源設定は変更していない。

[ライセンスと間接依存の全件表](LICENSES.md)に取得元、導入先、用途、検証範囲を記録した。ロックファイルの全エントリに対応する配布先は `registry.npmjs.org`。実際に導入した28件のパッケージ名・版・ライセンスがロックファイルと一致した。今回の `npm audit` の検出件数は0件。

### 検証記録

- Blenderのバックグラウンド実行で4×4のPNGを作成・再読込し、検証用立方体に割り当てた。.blendを保存し、2,720バイトのGLBを出力して再読込した。
- Three.jsで1メッシュ、寸法2×2×2、三角形12枚を確認。5環境すべてで中央画素のRGBAは `[0,251,0,255]`、背景は `[0,0,0,255]`。WebGLエラー、ページ例外、コンソールエラー、通信失敗は検出されなかった。
- `npm run preflight` と `npm test` が成功。別の日本語と空白を含むパスにGitから複製し、既存のnpmキャッシュで `npm ci --offline --ignore-scripts --no-fund --no-audit` を実行。6件すべてが合格し、テスト後の複製にGit差分なし。
- 新規の開発ブランチ `feature/original-dungeon-rpg` で環境設定とテストをコミット。既存の個人メールを含めないよう、この準備作業ではコミット単位で非個人用の作者名義を指定した。以前からある日本語名の報告書は変更していない。
- 本人による再認証の後、指定された [scader78/veylune](https://github.com/scader78/veylune) の管理権限とPR機能を再検証した。Gitの保存形式の相違を解決し、準備コミットを既存の `main` から分岐したローカルの開発ブランチに反映した。pushのドライランに成功。実際のpush、PRの作成・更新、CI実行は行っていない。[Git確認記録](GIT_REPORT.md)を参照。

[環境判定と再現手順](ENVIRONMENT.md)にブラウザ別の検証結果、利用可能なツール、再認証手順を記載した。この段階の検証用データはゲーム用アセットではなく、テスト後に削除した。
