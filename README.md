# Intarsia

論文のPDFとWeb記事を原文のまま読み、選択箇所の隣で訳、メモ、図、操作できる道具を作るデスクトップアプリ。Windowsで検証中の開発版です。[受け入れ結果と残件](docs/results.md)を確認してください。

## 起動と試験

Node 22.16.0 と npm を使用します。

```sh
npm ci
npm run fixtures
npm run build
npm start
```

型検査は `npm run typecheck`、統合試験は `npm test`。WindowsとmacOS向けの未署名フォルダーを作るには各OSで `node scripts/package.mjs --test` を実行します。.local 以下に出力し、その実行ファイルで統合試験を行います。macOSは未検証です。

既存のCodexログインがある環境で `node scripts/smoke.mjs --live` と `node scripts/smoke.mjs --figure` を実行すると試験用抜粋と式画像を実際に送信します。後者は証跡画像を更新します。図の変更時はソースも送信します。ACPには読み取り専用を指定して権限要求を拒否します。外部プロセスのファイルアクセス全般を遮断した保証はありません。機密資料での使用は避けてください。

## 保存と復旧

Electron の userData（通常 Windows は %APPDATA%/intarsia、macOS は ~/Library/Application Support/intarsia）に reader.sqlite とPDFのコピーを保存します。「資料」の「バックアップと書き出し」で新しいフォルダーにDB、PDF、records.json、notes.mdを保存します。削除を取り消せるメモや図のコードも含むため非公開で保管してください。

終了後、自分のバックアップフォルダーを別の場所にコピーし、`npm start -- --user-data-dir="コピー先の絶対パス" --safe-mode` で開いてください。拡張停止中は図の実行を拒否します。復旧後も同じパスを指定し、図を再開するときは --safe-mode を外します。Webサイトの認証状態は復元しません。

## 初版の目標

研究者が論文から式を選び、隣に投影のシミュレーションを生成する。別タブのWeb記事から近似条件を選び、同じ図に結びつける。条件を変えて確かめた結果をメモする。数日後にメモから式と記事に戻り、前回の設定で図を動かす。

この一連の操作と、翻訳、要約、前提知識の補足、章節・概念・引用の探索を一つのアプリで通す。読んでいる最中に必要になった操作をエージェントに追加させ、他の文献でも使えるようにする。

## 開発資料

| 読む順 | 資料 | 決めること |
|---|---|---|
| 1 | [DESIGN.md](DESIGN.md) | 既定画面、操作、視覚仕様 |
| 2 | [設計](docs/architecture.md) | 文書、選択、メモ、生成物、権限の境界 |
| 3 | [技術選定](docs/stack.md) | 再利用する実装、検証点、切り替え条件 |
| 4 | [実装計画](docs/plan.md) | 依存順、作業単位、完了条件 |
| 5 | [受け入れ試験](docs/acceptance.md) | 再現入力、期待結果、失敗時の挙動 |
| 6 | [AGENTS.md](AGENTS.md) | Codexへの作業指示 |

最初の対象はWindowsとmacOS。ローカルのPDFとアプリ内ブラウザを同等に扱う。文書、注釈、生成物はローカルに保管する。外部モデルへの送信範囲は送信前に確認・変更できる。実装時に起動手順、対応環境、制限事項をこのファイルへ追記する。
