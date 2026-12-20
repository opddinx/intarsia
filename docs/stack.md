# 技術選定と再利用の判断

2026-12-20の画面改修では、[Readestの注釈画面](https://raw.githubusercontent.com/readest/readest/main/data/screenshots/annotations.png)で読書面と注釈一覧の幅、選択直近の操作列を確認した。[PaperLabの読書画面の公開例](https://raw.githubusercontent.com/khannoussi-malek/PaperLab/main/.github/assets/feature-reading.png)からは、強調箇所の近くで注釈を操作する構成を参考にした。両アプリの画像やコードは製品に含めていない。Dockviewは配置に使い、タブと選択操作は既存のReact画面にLucideを組み込んだ。ライセンスは THIRD_PARTY_NOTICES.md に収録。

設計上の初期選定。組み合わせの動作はP0で検証する。利用する版、コミット、ライセンス、再配布条件、対応OS、検証結果を実装PRに記録する。インストール時に安定版を確認し、互換性のある組をlockfileで固定する。

## ホストの選択

Electronで薄いホストを作る。PDFと実際のブラウザを同じ作業面で扱い、生成した道具を任意の位置に配置し、エージェントのプロセスを管理するため。代償はメモリ、配布サイズ、ブラウザ更新と権限管理。アプリ独自の責務は選択の統合、原文への永続的な参照、生成物の管理、各ペインの連動に集中させる。

| 候補 | 再利用する部分 | 採用の境界 |
|---|---|---|
| [VS Code Paper Viewer](https://github.com/JeffryCA/vs-paper-viewer) | 範囲からチャットへの導線、引用移動 | VS Code依存のタブとチャット連携は設計参考。既定UIとブラウザ統合の自由度を優先 |
| [Zotero Agent](https://github.com/54yyyu/zotero-mcp/tree/main/plugin) | ACP接続、選択・矩形添付、引用復帰の事例 | Zotero固有イベントに依存。plugin/package.jsonはAGPL表記。直接移植せず、文献連携は公開インタフェース経由 |
| [Claudero](https://github.com/MuiseDestiny/zotero-claudero) | 送信時の軽量な添付とMCPでの追加取得 | 既存のZotero利用者の導線を参考にする。Gecko用UIは持ち込まない |
| [Readest](https://github.com/readest/readest) / [PaperLab](https://github.com/khannoussi-malek/PaperLab) | 閲覧時の密度、原文とメモの双方向移動、生成元の区別 | 全体のforkは不要。ライセンス未確認部分は挙動の参考に限る |
| [MCP Apps Basic Host](https://github.com/modelcontextprotocol/ext-apps/tree/main/examples/basic-host) | AppBridge、隔離フレーム、イベント受信 | 既存パッケージを使う。サンプルの開発用サーバーや権限設定は製品に直結しない |

## ランタイムとUI

- pnpm workspace、TypeScript strict、Electron、React、Vite。配布はElectron Forgeを第一候補とし、開発版とパッケージ版でpreload、worker、子プロセスを確認。OS依存はmainに留める。
- [Dockview](https://dockview.dev/docs/core/state/save/) のReact版で分割、移動、タブ、配置保存を利用。shadcn/uiとRadixの必要な部品、Lucide、CSS変数でDESIGN.mdに合わせる。既製の管理画面テンプレートは使わない。
- [Tiptap](https://tiptap.dev/) のOSS部分でメモを編集。Markdownの生HTMLを無効化し、KaTeXは信頼設定を制限。関係図は[React Flow](https://reactflow.dev/)とDagre、章節は通常のツリー。3D図は必要時だけThree.jsをロードする。
- SQLiteはElectron同梱Nodeで利用可能なら node:sqlite、条件が合わなければbetter-sqlite3を対象ABI向けに再ビルド。SQLとマイグレーションを一箇所に置く。テストはVitest、Playwright Electron、パッケージ実機確認。

## 文書表示

### PDF

第一候補は [MCP Apps PDF Server](https://github.com/modelcontextprotocol/ext-apps/tree/main/examples/pdf-server)。[選択処理](https://github.com/modelcontextprotocol/ext-apps/blob/main/examples/pdf-server/src/mcp-app.ts)と[操作経路](https://github.com/modelcontextprotocol/ext-apps/blob/main/examples/pdf-server/server.ts)を基準にする。選択文字列の再探索は短い記号と同一語に弱い。ビューの一時IDは保存用IDに使わない。

P0で [EmbedPDF](https://github.com/embedpdf/embed-pdf-viewer) のHeadless版を同じ入力で比較。原本の連続スクロール、選択矩形の取得、ページ移動、ローカル開封、再表示、キーボード操作を必須とする。公式例に大規模なUI変更や常駐サーバーの改造が必要ならEmbedPDFに寄せる。両者が不合格のときだけPDF.jsの既存viewer機能を組み合わせる。[PaperCraft](https://openreader.semanticscholar.org/PaperCraft) は重畳表現の参考。製品に複数のPDFエンジンを残さない。

### Web

[WebContentsView](https://www.electronjs.org/docs/latest/tutorial/web-embeds) でサイトを直接開く。外部サイトを埋め込みiframeに限定しない。[Electronのセキュリティ指針](https://www.electronjs.org/docs/latest/tutorial/security)を適用する。ネイティブビューとReactの重なりはP0の重点項目。扱えない場合は同じセッションに接続する独立ブラウザウィンドウを検証し、ペイン内との違いを記録する。

[W3C Web Annotation](https://www.w3.org/TR/annotation-model/) のTextQuoteSelectorとTextPositionSelectorを参考にし、既存の[Apache Annotator](https://github.com/apache/incubator-annotator)等のDOM選択ライブラリを保守状況と実測で判断。[Readability](https://github.com/mozilla/readability)は複製DOMからの本文取得に限定。外部ブラウザ拡張は同じ選択契約を再利用する将来の入口。

## エージェントと生成UI

| 境界 | 使うもの | 実装側に残る責務 |
|---|---|---|
| アプリ ↔ エージェント | [ACP SDK](https://github.com/agentclientprotocol/typescript-sdk)と[codex-acp](https://github.com/agentclientprotocol/codex-acp) | 子プロセス、能力交渉、送信内容の確定、停止、権限UI、再接続 |
| エージェント ↔ 資料 | [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) | 読書セッション単位の認可、ID解決、検索、保存。ローカルstdioブリッジまたは対応するMCP転送を選択 |
| ペイン ↔ ホスト | [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) のAppBridge | ホストがビューごとに最新状態を受け、添付内容へ変換。updateModelContextはACPへ自動転送されない |
| 生成ソース ↔ プレビュー | esbuild、固定済みReact等、隔離HTML | ローカルMCPサーバーからUIリソースを公開、版と状態を管理。AppBridgeが不要な単体図は隔離HTMLでも可 |

最初はCodexで実証する。ACPで要求権限、画像、MCP接続、変更通知に重大な欠落があれば[Codex App Server](https://developers.openai.com/codex/app-server/)で同じケースを確認して片方を採用。生の端末出力の解析に依存しない。Claude Code等はACP互換性試験後に有効化する。

## 初版で増やさない依存

- 翻訳・要約は同じエージェントとテンプレートを使う。別のモデル課金経路は不要。
- 既存図の状態更新で済む操作はローカルで行う。定型パネルの反復生成にコストが出た段階で[json-render](https://github.com/vercel-labs/json-render)を検討する。
- SQLiteの検索、文献間の明示リンク、DOI、BibTeX等の取り込みから開始。ベクトルDBや文献管理全体の再実装を前提にしない。
- CLIペインはACPを通じた開発指示、差分、実行状況を標準にする。生の対話シェルが必要ならxterm.jsとPTYを別権限で追加する。

## 公開リポジトリでの扱い

ソースの複製前に対象ディレクトリ、サブパッケージ、アイコンやフォント等のライセンスを個別に確認。由来、版、変更、必要な表示を THIRD_PARTY_NOTICES.md に記録。ルートのライセンスをユーザーに代わって決めない。試験用PDF、記事、画像は自作または再配布を確認したものに限る。
