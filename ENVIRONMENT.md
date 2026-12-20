# 開発環境と再検証手順

## 完成版の環境

2026年12月19日～20日（日本時間）。実装・検証はWindows x64、PowerShell、Node.js 26.9.0、npm 12.2.0、Blender 5.3.0で行った。テストではTypeScriptをNodeから直接インポートするため `package.json` でNode 22.18以上を指定した。再現時は検証済みの26.9.0を推奨する。

ゲーム用に追加したパッケージは [@fontsource/shippori-mincho 5.3.1](https://registry.npmjs.org/@fontsource/shippori-mincho/-/shippori-mincho-5.3.1.tgz) のみ。SIL OFL 1.1、配置先 `node_modules/@fontsource/shippori-mincho`。公式npmから `npm install --save-exact --ignore-scripts --no-audit --no-fund @fontsource/shippori-mincho@5.3.1 --registry=https://registry.npmjs.org` で導入し、フォント読込・ゲーム表示・静的サイトと単一HTMLの両ビルドを確認した。フォントはOSに登録しない。ロックファイルはプロジェクト自身を除く75エントリで、プラットフォーム別の候補も含む。Windowsで実際に導入したのは準備時の28件と追加の1件。各直接依存の版を `npm ls --depth=0` で照合した。

### ソースから再現する

クリーンな複製内で次を実行する。ゲームの起動だけなら[README](README.md)の単一HTML版も使える。

```powershell
npm ci --ignore-scripts --no-fund --no-audit
npm test
npm run build
npm run offline
npm run preview
```

### ブラウザで再検証する

プレイ用のサーバーとは別に、各テストがローカル配信と一時ブラウザプロファイルを管理する。未導入の場合だけ `node node_modules/playwright/cli.js install --no-remove chromium webkit` でフル版ChromiumとWebKitを準備する。全5環境のテストにはChromeとEdgeも必要。PlaywrightのWindows版WebKitは音声APIなしで動作した。端末固有のGPU性能、物理スピーカー、iOSのブラウザUI、ノッチは実機確認が必要。

```powershell
npm run test:matrix
npm run test:offline
npm run test:playthrough
npm run test:recovery
npm run test:world
```

`test:browser` はChromiumのPCとタッチの2設定を対象にする。`test:matrix` はChrome、Edge、モバイル設定のWebKitも加える。静的サイト版はビルド直後に検証する。`test:offline` は `VEYLUNE.html` をディスクから直接開く。`test:playthrough` は通常のキーとボタン操作で地図93を攻略する。[攻略手順](docs/logic.md)に記載した環境変数で配信中の完成版も指定できる。`test:recovery` は一時ブラウザ内で保存・モデル読込・WebGLの障害を模擬する。テスト用の生成物は `.cache/` に置く。CIはUbuntuで単体テストと両ビルドを行い、Windowsのブラウザ検証は別途実施する。

モデルの再生成には[Blender手順](docs/hero.md)を使用する。Gitに保存したGLBをそのまま使う場合はBlenderやPythonの準備は不要。[GPUとソフトウェア描画の計測条件](docs/world.md)も確認できる。

## 開発開始前の環境確認記録

2026-12-19（日本時間）に行った PHASE 0 の調査。対象は [scader78/veylune](https://github.com/scader78/veylune) のローカル作業フォルダ「ターン制3DダンジョンRPG」。ゲームの開発時間は未計測。未解消のREQUIRED項目はない。

## 判定

| 判定 | 対象 | 実測結果と制約 |
| --- | --- | --- |
| READY | ローカル開発 | Windows 11 Home x64、ビルド 26300。Core i7-9700F 8コア、RAM 15.92 GiB（調査時空き8.13 GiB）、GeForce RTX 2060 SUPER。Cドライブの空き369.3 GiB。 |
| READY | 無人実行の電源条件 | 電源プランはバランス。AC時の自動スリープ・休止は両方0秒（無効）。電源設定は変更していない。手動終了、OS更新、回線断は防止していない。 |
| READY | 開発支援 | T3 Code 上の Codex、GPT-6.3 Astra、Persistentで実行中。Codex CLI 0.177.1。PowerShell、ファイル作成・読込・更新、Git、ローカルコマンドを実行。開始時にプロジェクトと上位フォルダに AGENTS.md は見つからなかった。 |
| READY | ネットワークとビルド | npm公式レジストリとGitHubの公開エンドポイントにHTTPS接続。Node.js 26.9.0、npm 12.2.0、TypeScript 7.1.2、Vite 8.4.4、Three.js 0.187.0。型検査、開発サーバー、静的ビルド、ビルド後のHTTP配信を検証。 |
| READY | 3D・画像 | Blender 5.3.0、内蔵Python 3.13.13。バックグラウンドでbpy、PNG入出力、マテリアル、.blend保存、GLB出力・再読込を確認。外部Python 3.13.16でJSONを読込。pip 26.2.1の起動を確認。 |
| READY | ブラウザ | Playwright 1.65.0でPCとタッチ環境を自動操作。T3の一時タブでもWebGL 2、NVIDIAの描画デバイスとAudioContextの存在を確認し、タブは閉じた。 |
| READY | ローカルGit | Git 2.53.0.windows.2。既存のユーザー名とメールは設定済み。初回に作業フォルダ内にGit履歴なし。開発ブランチ `feature/original-dungeon-rpg` で準備ファイルを追跡し、別フォルダへの複製でも検証した。 |
| READY | GitHub認証 | GitHub CLI 2.89.0。本人のブラウザ再認証後にアクティブなアカウントとAPI応答を確認。認証情報はOSの資格情報ストアにある。 |
| READY | GitHub対象と権限 | 指定された公開リポジトリの管理権限、push権限、PR機能、作成ポリシーを確認。開発ブランチへのpushのドライラン成功。実際の送信とPR作成・更新はPHASE 1で行う。[Git確認記録](GIT_REPORT.md)を参照。 |
| OPTIONAL | Git LFS | 3.7.1。一時複製で4バイトのファイルをLFSポインタとして登録できた。現時点で大型ファイルはなく、本体の追跡ルールにLFSは設定していない。リモート容量・料金は未確認。 |
| OPTIONAL | サブエージェント | T3の機能照会およびCodexのモデル一覧で起動機能と同一モデルを確認。現在の上限は親を含む4枠。PHASE 0では子の実行や並列制作はしていない。利用できない場合は担当範囲を順番に処理する。 |
| OPTIONAL | MCP・画像生成 | 環境とプロジェクトの追加MCP設定は0件。Blender MCPは未接続。実証済みのBlender CLIとbpyを使える。画像生成ツールは一覧にあり、実生成・個別の課金条件は未確認。使えない場合はBlenderとブラウザの描画機能を使う。 |
| OPTIONAL | iPhone実機 | Windows上でモバイル設定のChromiumとWebKitを検証。iOSの実機、Safari本体、実機特有の音声・描画速度・画面端の挙動は未確認。 |

このセッションではコマンド実行、差分編集、時計、Web調査、画像確認、T3プレビュー、GitHub関連のT3ツール、OpenAI開発資料およびアプリ連携のインターフェースを利用可能。表示されるツールだけでは各サービスの認証や実行成功を保証できない。関連スキルとして `frontend-design`、`design-taste-frontend`、`emil-design-eng`、`ui-ux-pro-max`、`imagegen`、`web-design-guidelines` などが登録されている。今回は制作スキルの実行は不要だった。

## ローカル検証の再現

プロジェクトのルートで実行する。既に依存関係とブラウザが揃っている場合は `npm run preflight` だけでよい。環境を新しいフォルダに複製した場合は、Node.js・npm、Blender、Chrome、EdgeがあるWindows環境で以下を実行する。検証時と同じ版のNode.jsを推奨する。[Viteの公式要件](https://vite.dev/guide/#scaffolding-your-first-vite-project)はNode.js 20.19以上の20系または22.12以上。

```powershell
npm ci --ignore-scripts --no-fund --no-audit
node .\node_modules\playwright\cli.js install --no-remove chromium webkit
npm run preflight
```

既定のBlender実行ファイルは `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`。別の場所にある場合はセッションの `$env:BLENDER_PATH` に実行ファイルのフルパスを設定する。PATH上の `blender` も利用可能。OSのPATHや実行ポリシーを変更する必要はない。

テストは一時ディレクトリでサンプルを生成する。Viteの配信先は `127.0.0.1` のみ。ブラウザのテストページは同じ配信元への要求だけを許可し、検証後にサーバー、ブラウザ、一時ディレクトリを片付ける。検証画面のPNGはGit管理外の `.cache/preflight/` に保存する。実行結果は親テスト1件とブラウザ5件の合計6件で判定する。

| 対象 | バージョン | 検証した入力 | WebGL 2・GLB・PNG | メモリ上の音声生成 |
| --- | --- | --- | --- | --- |
| Chrome | 159.0.8154.112 | マウス | 成功 | 成功 |
| Edge | 159.0.4402.55 | マウス | 成功 | 成功 |
| Chromium | 158.0.8127.18 | マウス | 成功 | 成功 |
| Chromium モバイル設定 | 158.0.8127.18 | タッチ、縦横 | 成功 | 成功 |
| WebKit モバイル設定 | 27.2、ビルド2388 | タッチ、縦横 | 成功 | APIなし |

モバイルの縦画面はPlaywrightのiPhone 13設定（390×664 CSSピクセル）、横画面は844×390。全環境で日本語のlocalStorageの読み書き、描画中央と背景の色、メッシュ数、寸法、三角形数、画像サイズ、JavaScript例外・コンソールエラー・通信失敗の有無を確認した。実際のスピーカー出力は試していない。[PlaywrightのWebKitとSafariの違い](https://playwright.dev/docs/browsers#webkit)を考慮し、ゲーム側では音声APIがない状態でも動作できるようにする。

## GitHubの再確認手順

現時点で再ログインは不要。今後は認証とリモートを以下で照合できる。

```powershell
gh auth status --hostname github.com --active
gh api user --jq .login
git remote get-url origin
gh repo view scader78/veylune --json nameWithOwner,visibility,viewerPermission,defaultBranchRef
```

[認証状態](https://cli.github.com/manual/gh_auth_status)が無効で、本人が再認証する場合のみ `gh auth login --hostname github.com --git-protocol https --web` による[公式のブラウザ認証](https://cli.github.com/manual/gh_auth_login)を使う。認証コード・トークン・出力全文をチャットに貼らない。再インストールや再起動は不要。

認証や送信先を確認できない間は、GitHubへのpush・PR・CI確認を完了扱いにしない。PHASE 1の開始後に認証切れや通信断が起きた場合はローカルの検証とGit記録を継続する。追加費用、セキュリティ設定変更、別途の同意が必要な作業は行わない。
