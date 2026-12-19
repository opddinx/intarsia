# 2026-12-20 デスクトップ開発版の受け入れ結果

T01〜T12の対象操作を検証。Windowsローカルで実エージェントと外部URLを使用し、[Windows・macOS CI](https://github.com/opddinx/intarsia/actions/runs/50526800151)では型検査、単体試験、ビルド、復旧試験、未署名配布版の統合試験を確認した。試験用の入力は scripts/fixtures.mjs で生成。Node 22.16.0、Electron 45.8.2。判定は下記の操作と入力に限る。[計画](plan.md)の全機能や一般配布の承認を意味しない。

## 個別に通った試験

- PASS　型検査、Viteビルド、node --test tests/quote.test.mjs tests/widget.test.mjs の8件。ビルドにはcryptoの外部化とチャンクサイズの警告あり。
- PASS　Playwright + Electron。実WebContentsViewにDOM Rangeを設定し、PDFはマウスで選択。ファイルダイアログだけ試験パスを返す。未署名Windows版でも混在メモ、リンク、JSON、Markdown、バックアップから再起動してPDF描画と確認状態を検査。
- PASS　実Codexの翻訳、読解、図の生成と2回の変更。T07の指示には検査用DOM識別子と点群の固定条件を含めた。数値の正解はスクリプト側で照合。旧live0.png、live1.png、depth8.pngは先行試験。今回の証跡はt07-0〜2。

## 全条件との照合

|ID|判定|結果と残件|
|---|---|---|
|T01|PASS|smoke.mjsで2番目のJの範囲 (52,126)–(57,138) を確認。50/200/100%、90度ずつ4回、ペイン閉鎖とプロセス再起動後に四隅を比較し各軸2 CSS px以内。再起動時の差0。|
|T02|PASS|画像のドラッグ競合を解消。段・ページ境界の本文順とページ別範囲、式の切り抜き座標と画像専用PDFの空文字を確認。|
|T03|PASS|--public でGitHubのrobots.txt選択と非表示時のフォーカス確認。ローカル記事でSPA履歴、再読込、PDF分割、最大化、切り抜きを検証。|
|T04|PASS|実記事の段落追加後にJへ復帰。複製と消失で保留し、見出しへ再接続後も元のJを表示。|
|T05|PASS|--reading 実ACP応答前にPDFから記事へ切替。PDF単独、重複添付除外後のPDF＋Web、停止後の履歴件数を検査。|
|T06|PASS|--reading 同一段落で7操作。原文の式、100字以内、前提区別、ピンホール仮定と投影直線を目視。単独比較は資料不足と回答。2件比較はT05。4文字を保存し編集、親回答と記事リンクを操作。|
|T07|PASS|--figure 実Codexで[点群と楕円](evidence/t07-0.png)、[RMS](evidence/t07-1.png)、[配色とReset](evidence/t07-2.png)を順に生成。各版のソースは同名.js.txt。深度4/8のσと固定8点のRMS 1.119083、一定深度0を照合。構文エラーから版1復帰、Web式へ複製。scripts/offline.mjs にバックアップ先を渡して再起動し複製だけ深度8、原版4を確認。|
|T08|PASS|offline.mjs で混在メモ編集・図固定後にページ移動、再起動。サーバー停止中も保存抜粋、版、深度8、PDFスクロール814pxを復元。|
|T09|PASS|isolation.mjs 実記事の指示を翻訳として実ACPへ渡し、別セッション読取拒否、保存データ不変、図のHTTP・file拒否と受信0件、無限ループ停止を確認。MCPは非公開。|
|T10|PASS|--screens --live とoffline.mjs --screensで1440/1024両テーマ、PDF200%、長い題名、Tab、Esc、Shift矢印、変換中キーイベントを確認。実IMEは未検証。reviewのwebは別描画の本文。|
|T11|PASS|--outline でPDF埋込目次、文字サイズによる候補、Web見出し、引用元PDFを確認。追加試験で図と別PDFの式を選択して直接接続。関係種別変更、確認、再読込、原文復帰、章節編集保持と解除を検証。|
|T12|PASS|Windows・macOSのCIでv1→v2移行、破損配置隔離、確定保存後の強制終了、配置初期化、原本と保存コピーのハッシュ、拡張停止、未署名版、バックアップ再起動を確認。|

## 再現

READMEのビルド後、次の各コマンドを個別に実行する。実接続試験は既存のCodexログインと通信を使い、出力は毎回変わり得る。公開URL試験はGitHubのrobots.txtを読む。

```sh
node --test tests/quote.test.mjs tests/widget.test.mjs
node scripts/smoke.mjs --outline --public
node scripts/smoke.mjs --live --screens
node scripts/smoke.mjs --reading
node scripts/smoke.mjs --figure
node scripts/offline.mjs "<--figure が表示する Offline test profile のパス>" --screens
node scripts/isolation.mjs
node scripts/recovery.mjs
node scripts/package.mjs --test
node scripts/perf.mjs
```

[画面記録](evidence/review)は1440×900と1024×768を両テーマで撮影。articleとtranslationの本文部分はPlaywrightが取得できない別のWebContentsViewで、本文画像はwebを参照。固定図は独立ウィンドウ。IMEは合成イベント。T09の権限試験はアプリが公開する経路に限り、外部ACPプロセスの全システムコールは監査していない。

## 性能

Windows、Core i9-10920X、100%表示。8baf0c8で各1回の予熱後に20回ずつ実行。単位はms、各欄は中央値 / p95。初回表示は開くボタンから1ページ目画像のデコードまで。選択はマウス解放からペインの引用表示まで。図は保存済み実生成ソースのローカル再表示。ネットワーク待ちは含まない。

|PDF|初回表示|選択|ペイン閉鎖|図の再表示|
|---|---:|---:|---:|---:|
|3ページ|317.5 / 482|10 / 12|44.5 / 57|412 / 458|
|100ページ|1543.5 / 1663|49.5 / 95|129.5 / 228|411.5 / 497|

100ページの初回中央値は見出し抽出の分割前に1897ms。20回の開閉前・10回・20回のElectron全プロセスのワーキングセット合計は3ページで573836 → 756692 → 834264 KiB、続けて100ページで851004 → 910256 → 894628 KiB。全測定点でプロセス4、ipcMainリスナー5。メモリは初回水準には戻らず、長期の増加傾向は未確定。全React購読は未計測。後続のドラッグ確定変更後の再計測は別途必要。

## 範囲外と制限

[先行検証](decisions/000-p0-progress.md)は当時の記録。単ページ公式例とHeadless版の全項目同条件比較、pnpmでのクリーンインストール、MCP追加取得、Zotero取込、署名、再配布条件の最終確認は未完了。macOSはCI上の検証で、実機での実Codex、外部サイト、OS固有の日本語入力は未確認。公開配布は保留。
