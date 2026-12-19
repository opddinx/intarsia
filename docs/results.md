# 2026-12-20 Windows 開発版の受け入れ結果

初版の公開は保留。Node 22.16.0、Electron 45.8.2、1440×900、P6の scripts/fixtures.mjs で作る3ページPDFとループバック記事を使用。試験入力は[全仕様](acceptance.md)の一部。実行手順は[README](../README.md)。未実装の条件がある項目はFAIL、一連の操作を実施していないものはNOT RUNとした。

## 個別に通った試験

- PASS　型検査、Viteビルド、node --test tests/quote.test.mjs tests/widget.test.mjs の8件。ビルドにはcryptoの外部化とチャンクサイズの警告あり。
- PASS　Playwright + Electron。実WebContentsViewにDOM Rangeを設定し、PDFはマウスで選択。ファイルダイアログだけ試験パスを返す。未署名Windows版でも混在メモ、リンク、JSON、Markdown、バックアップから再起動してPDF描画と確認状態を検査。
- PASS　開発版で実Codex ACPを使用。--live で記事のJの翻訳応答を受信。--figure で[式画像](evidence/crop.png)と具体的な数式指定から[投影図](evidence/live0.png)を生成、[Reset追加](evidence/live1.png)を指示。表示は深度4で40と20、[深度8](evidence/depth8.png)で20と10 px。数値は画面とログで照合。版1復帰、構文エラー後の再表示、DB復元後のWeb式への複製まで成功。iframeの selectionText が (fx/z, fy/z) に変わったことを検査。式の自動解釈や再計算の証明にはならない。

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
|T11|PASS|--outline でPDF埋込目次、文字サイズによる候補、Web見出し、引用元PDFを確認。関係種別変更、確認、再読込、原文復帰、章節編集保持と解除を検証。|
|T12|BLOCKED|Windowsでv1からv2への移行、破損配置隔離、保存後の強制終了、配置だけの初期化、PDFハッシュ一致、拡張停止を検証。両OSのCI結果待ち。|

P0の[先行検証](decisions/000-p0-progress.md)に続いてHeadless版で選択と矩形を統合。単ページ例との網羅比較、100ページのp95と20回開閉の計測は未実施。npmで検証しpnpm運用は未確定。Windows/macOS CIは定義を追加、実行結果未確認。署名、再配布条件の最終確認は未実施。
