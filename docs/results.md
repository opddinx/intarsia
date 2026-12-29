# デスクトップ開発版の受け入れ結果

## 2026-12-29　T10修正後の再試験

[Windows・macOS CI](https://github.com/opddinx/intarsia/actions/runs/52477935786)で通常倍率、2倍描画、IME変換中の送信防止、復元、パッケージ版を検証した。macOSの実画面は[両ペイン表示](evidence/mac-dpi-224-816-400.png)と[左を畳んだ状態](evidence/mac-dpi-0-640-384.png)を参照。実CodexとOS標準IMEの試験はWindowsで実施した。

WindowsでT01〜T12を再実行した。下表が最新の判定。今回の変更は [c05cb2d](https://github.com/opddinx/intarsia/commit/c05cb2d) から [3d568ae](https://github.com/opddinx/intarsia/commit/3d568ae) まで。[画面ごとの確認方法と対象範囲](design-audit.md#t10の再試験)を参照。

| 試験 | 判定 | 実行結果 |
|---|---|---|
| T01・T02 | PASS | 2番目のJは再起動後も [52,126,57,138]。倍率・回転・ペイン変更、段・ページ境界、矩形の画素、画像のみのページを確認。 |
| T03・T04 | PASS | ローカル記事と公開URL、Web PDF、履歴と分割、SPA、引用の挿入・複製・消失と手動再接続。副ペインと5パネルも確認。 |
| T05・T06 | PASS | 実Codexで応答先、明示添付、停止、7操作、4文字の再選択を検証。保存された回答を answers と history で再試験。 |
| T07 | PASS | 実際に[初版](evidence/t07-0.png)を生成し、[RMS](evidence/t07-1.png)と[配色・Reset](evidence/t07-2.png)を順に追加。z=4と8で標準偏差40/20、20/10px。深度一定のRMS、構文エラー時の保護、旧版復帰、[Web複製](evidence/t07-web.png)、オフライン再操作を確認。 |
| T08 | PASS | 接続不能のプロファイルで固定図、入力、出典、本文、位置834とページ追従を復元。 |
| T09 | PASS | isolation と scope で実エージェントへの記事内命令、未承認の保存、別セッション、図の通信・読取・停止を検証。 |
| T10 | Windowsの試験範囲でPASS | Tab、Esc、[実IME](evidence/windows-ime.png)、PDF検索とWebフォーム、長い文書名、ドラッグ代替、[関係図と一覧](evidence/reader-graph-1440-light.png)、48画面の対象寸法、2倍描画を確認。macOS標準IMEとOS全体の拡大設定変更は未検証。 |
| T11 | PASS | 目次の有無、章節の編集、Webの枝の追従、4種の関係、確認・解除・再起動を検証。 |
| T12 | PASS | 破損配置、異常終了、DB更新、復元、書き出し、未署名パッケージの試験。 |

型検査、ビルド、単体9件が成功。設定初期化の確認で一度タイムアウトしたため、保存前に「補足」のチェックと回答言語を確認し、保存画面が閉じた後に「補足」の再表示を検証した。同じオプションの組み合わせで再試験に成功。実接続は一時セッションを使い、通常履歴973件、アーカイブ17件は前後で変化なし。

## DESIGN.md 再監査と受け入れ再試験

2026-12-29　Windows、Node 22.16.0、Electron。今回の変更中に実行した試験を集計した。実接続はWindowsの一時セッションで実施し、Webの章追従を追加した後は表示・配置とパッケージ試験を再実行した。T05〜T07の実生成は章追従の追加前。[画面別の照合、仕様との差と未試験範囲](design-audit.md)を参照。以下の過去の記録と異なる場合はこの表を優先する。

| 試験 | Windows判定 | 今回の確認内容 |
|---|---|---|
| T01 | PASS | smoke。2番目のJは [52,126,57,138]。倍率・回転・再起動時の四隅を照合。 |
| T02 | PASS | 段・ページ境界、画像、矩形を確認。メモ復帰で回転が変わる不具合を直し矩形の一致を再試験。 |
| T03 | PASS | 試験記事、公開URL、Web PDF、履歴、分割と再起動。workspace と alignment で副ペイン、選択列と章の切替も確認。 |
| T04 | PASS | 挿入、複製、消失、手動再接続を smoke で確認。 |
| T05 | PASS | 実接続で応答先、複数資料の添付、削除と停止を確認。design で曖昧な指示の候補選択を別に試験。 |
| T06 | PASS | 実接続で7操作。保存回答、再選択と履歴は answers・history で再確認。 |
| T07 | PASS | 実生成の[初版](evidence/t07-0.png)、[RMS追加](evidence/t07-1.png)、[配色とReset追加](evidence/t07-2.png)。f=800でz=4は40/20、z=8は20/10px。深度一定でRMSは許容誤差内の0。構文エラー時の保護、旧版復帰、[Web複製](evidence/t07-web.png)、オフライン再操作も確認。 |
| T08 | PASS | offline。保存版の図と入力、PDFとWebの抜粋、編集後の本文、スクロール位置834、ページ追従と固定を再起動後に照合。最初の固定操作の失敗はフォーカス修正後に2回再試験。 |
| T09 | PASS | 実エージェントへの記事内命令、別セッション、未許可保存、生成図の通信・読取・停止を試験。MCP scope も通過。外部プロセス全体の隔離保証は対象外。 |
| T10 | 一部確認 | design・screens・alignment、Windows/Chromium IME、キーボード、長い文書名、幅と高さを確認。全状態のOS拡大、Webフォーム競合、全ての操作寸法は未網羅。 |
| T11 | PASS | library と smoke --outline。章節編集、関係4種、確認状態、解除、再起動を確認。図と一覧の配置差は画面監査に記載。 |
| T12 | Windows・macOS PASS | recovery・portable・バックアップ復元と未署名パッケージ版で検証。 |

[実装 08d9737 のCI](https://github.com/opddinx/intarsia/actions/runs/52475220773)はWindowsとmacOSの両方で成功。仮想画面が狭く左右欄の同時表示ができない場合は、試験側でCSS表示幅を指定した。macOSで判明したメモ削除後の注釈のずれは、右欄のスクロール位置を戻して修正した。CIは実Codex接続、OSのIME、全画面の目視判定を含まない。

型検査、ビルド、単体試験9件も通過。Codexの通常履歴972件、アーカイブ17件は実接続の直前・直後で変化なし。後の再集計では通常履歴が1件増えた。追加分は codex-tui 由来で、試験の定型文や作業用プロファイルには一致しなかった。既存履歴の削除は行っていない。

## Webの選択操作と注釈の整列

2026-12-29　[実装 c5dcd41](https://github.com/opddinx/intarsia/commit/c5dcd41) の開発中にWindowsでT01〜T12を再検証した。実接続はCodexの一時セッション。通常履歴とアーカイブの件数は実行前後で変わらず、試験用の作業フォルダーに対応する新しい履歴はなかった。

### 実画面と操作

- [Web 1440×900](evidence/full-alignment-1440-light.png)・[1024×768](evidence/full-alignment-1024-dark.png)。選択確定後、アドレス欄と移動ボタンの場所に「訳す」「短く」「補足」「メモ」「…」を出す。切り抜きは「図解」「質問」「メモ」を優先。「…」をEscで閉じ、操作実行または右端の閉じるボタンで文書操作に戻る。URL入力コマンドのEnterが復帰したフォームを送信してタブが増える問題を修正した。
- [PDF 1440×900](evidence/aligned-pdf-1440-light.png)・[1024×768](evidence/aligned-pdf-1024-dark.png)。原文と対応するメモ・回答に細い印を付け、行の高さに並べる。同じ行の注釈は実測した高さと8pxの間隔を使って押し下げる。長文は内部をスクロールできる。
- `node scripts/alignment.mjs --screens` で実際のWebビューにマウスイベントを送り、再起動後も注釈が追従することを検査。Webの行は492.75pxから402.75px、PDFは560pxから460pxに移動し、先頭注釈の上端は各行から2 CSS px以内。Webの見出し変更で整列を解除し、元に戻すと再整列、本文削除後は解除した。長文を48px独立スクロールした後に削除したため、証跡に取消操作が残る。

位置合わせは表示中の行が対象。上部の選択内容や編集中のメモと重なる場合は、その下に並ぶ。固定メモ、表示外の行、位置を一意に特定できない引用、DOMに対応するテキストのないWeb切り抜きは自動整列しない。別ペインを含む複数の資料を同時に参照するときは、選択したWebペインまたは主画面を基準にする。

### 受け入れ試験の再実行

| 試験 | 判定 | 今回の確認 |
|---|---|---|
| T01 | PASS | 2番目のJの座標は倍率変更、回転、ペイン開閉、再起動後も (52,126)–(57,138) |
| T02 | PASS | 段とページをまたぐ選択、矩形の外周、画像のみのPDF |
| T03 | PASS | 実URL、試験記事、SPA、履歴、分割、副画面の選択操作列、5面復元、Web内のPDF |
| T04 | PASS | 追記後の再接続、重複と消失の保留、見出し変更時の誤整列防止 |
| T05 | PASS | 実送信後の資料切替、[2資料の添付](evidence/attachments.png)、除外、停止 |
| T06 | PASS | 7操作、[数式](evidence/derivation.png)、部分選択、編集履歴、親回答と原文への復帰 |
| T07 | PASS | 実生成した[投影図](evidence/t07-0.png)に[RMS](evidence/t07-1.png)と[配色変更](evidence/t07-2.png)を追加。深度4と8でσは40/20と20/10。構文エラー時の旧版維持、版復帰、[Web式への複製](evidence/t07-web.png)、オフライン再起動を確認 |
| T08 | PASS | 混在メモ、追従と固定、図の値、オフライン復元位置814px |
| T09 | PASS | 実接続で記事中の指示、別セッション、外部通信、ローカル読取、図の停止と復帰を確認 |
| T10 | PASS | 明暗両テーマ、2画面幅、200%、Windows IME、Tab、Esc、長いタブ名、キーボード配置、選択操作と位置合わせ |
| T11 | PASS | 章節、引用候補、関連付けの確認と削除、再起動後の反映 |
| T12 | PASS | Windowsの異常終了、破損配置、DB移行、バックアップ復元、原本ハッシュ、未署名配布版 |

下記の再現コマンドに加えて alignment.mjs を実行。型検査、ビルド、Node単体試験9件、scope.mjs も通過。実Codex、外部URL、日本語IMEと目視確認はWindowsのみ。[実装コミットのCI](https://github.com/opddinx/intarsia/actions/runs/52470534735) はWindowsとmacOSでともに成功。両環境で alignment.mjs と未署名配布版の統合試験を実行した。

## 2026-12-20 の記録

## 閲覧画面の再設計

[615b3df](https://github.com/opddinx/intarsia/commit/615b3df) をWindowsで実行。型検査、Node単体試験9件、scope.mjs、ビルドを通過。[WindowsとmacOSの配布版CI](https://github.com/opddinx/intarsia/actions/runs/50632932514)も成功。実Codexと日本語IME、外部URL、目視確認はWindowsのみ。以降の古い画面と結果は改修前の記録。

| 試験 | 判定 | 今回の確認内容 |
|---|---|---|
| T01 | PASS | 2番目のJの四隅は再起動後もページ相対で (52,126)–(57,138)。倍率、回転、ペイン開閉を検査 |
| T02 | PASS | 段・ページをまたぐ選択、式の矩形、画像PDFと保存後の座標を確認 |
| T03 | PASS | 実URL、試験記事、WebからのPDF、履歴、SPA、分割、副画面選択、最大化、5面配置の復元 |
| T04 | PASS | 追記後の同一文字、重複・消失時の保留、[位置の再指定](evidence/reader-full-missing-1024-light.png) |
| T05 | PASS | 実送信中のPDFからWebへの切替、明示した2件の添付と除外、停止を確認 |
| T06 | PASS | 実回答7件、[数式](evidence/derivation.png)、4文字の再選択、親回答と原文への復帰、編集履歴。単独比較は添付不足と回答 |
| T07 | PASS | [新規生成](evidence/t07-0.png) → [RMS追加](evidence/t07-1.png) → [配色とReset](evidence/t07-2.png)。実ソース3版を同名の .js.txt に保存。深度4から8でσが40/20から20/10、深度一定でRMS 0。構文エラー時に現行版を維持し、旧版に戻して[別の式に複製](evidence/t07-web.png)。オフラインで再起動し入力の独立性を確認 |
| T08 | PASS | PDFとWebを含むメモ、固定図、編集、出典、追従と復元位置814pxを確認。[固定時の文書側](evidence/reader-pinned-1440-light.png) |
| T09 | PASS | isolation.mjs で実接続。記事内の別資料取得・保存指示、生成物の外部通信とローカル読取、異常な図の停止と旧版維持を検査 |
| T10 | PASS | 1440×900と1024×768、明暗、[200%](evidence/reader-zoom-1024-dark.png)、Windows IME、Tab・Esc、長いタブ名の省略、キーボードによるパネル移動。選択バーと文字の間隔を実測し「短く」の指示を確認 |
| T11 | PASS | 章節編集、関連付け、確認・削除と再起動、引用候補を検査。[章節と関係図](evidence/reader-graph-1024-dark.png) |
| T12 | PASS | 復旧、書き出し、原本ハッシュ、バックアップ、未署名配布版を確認。Windowsで起動用プロセスだけを終了する場合があったため、Electron本体のPIDを取得して終了を検証してから復元するよう修正 |

### 画面確認と制限

実エージェント試験は一時セッションを使用した。試験の前後でCodexの通常履歴とアーカイブの件数に変化はなく、Intarsiaの試験用作業フォルダーに対応する履歴も増えていない。

[初回](evidence/reader-initial-1440-light.png)、[PDF](evidence/reader-pdf-1440-light.png)、[選択](evidence/reader-selection.png)、[Web](evidence/reader-full-article-1024-dark.png)、[翻訳](evidence/reader-full-translation-1440-light.png)、[自由配置](evidence/workspace-full.png)を確認。三段目の配置操作は「配置」で開く。設定が一つだけ折り返したため見出しへ移した。Webは本文を別ビューで描くため、Windowsのウィンドウ全体を撮影して選択と添付を照合した。

PDFの選択バーは通常の主画面に表示し、上下に収まらない場合は右ペインを使う。12月20日時点で残っていたWeb文書操作列の一時切替と注釈の自動整列は12月29日に実装した。狭い分割や高倍率では原文に横スクロールが生じる。T10は上記の受け入れ操作に対する判定。

再現には npm run fixtures と npm run build の後、node scripts/smoke.mjs を次の引数で別々に実行する。

- `--screens --commands --windows-ime --outline --links --public --live`
- `--reading`、続いて同じプロファイルで answers.mjs と history.mjs
- `--figure`、続いて出力されたバックアップを `node scripts/offline.mjs <バックアップ先> --screens` に渡す

補助試験は scripts 配下の workspace.mjs、studio.mjs、isolation.mjs、library.mjs、portable.mjs、recovery.mjs、package.mjs --test。初回は見出しと出典リンクの重複、閉じるボタンの名前の競合、タブ内の省略幅を測る対象の変更で停止した。修正後に各経路を再実行した。

## 改修前の記録

T01〜T12の対象操作を検証。Windowsローカルで実エージェントと外部URLを使用し、[Windows・macOS CI](https://github.com/opddinx/intarsia/actions/runs/50624314421)では型検査、単体試験、ビルド、復旧試験、未署名配布版の統合試験を確認した。試験用の入力は scripts/fixtures.mjs で生成。Node 22.16.0、Electron 45.8.2。判定は下記の操作と入力に限る。[計画](plan.md)の全機能や一般配布の承認を意味しない。

## 自由配置と連続使用

[2cc4b00](https://github.com/opddinx/intarsia/commit/2cc4b00)の開発中にWindowsでT01〜T12を再実行。T01〜T12のPASSは記載した操作と試験入力に限る。実Codexは一時スレッドを使用。ローカルの回答履歴と生成ソースは保存し、接続試験後に試験フォルダーと作成元を照合した結果、試験用の通常スレッドは0件。

- T03・T10。Webを左右に開き、副面だけで別URLへ移動。主面のURLが変わらず、副面の2番目のJの選択にそのURLと別のペインIDが付いた。PDFとWebの分割も確認。
- T07・T08。透視投影図の実生成、RMS追加、配色変更、構文エラー、版の復帰、異なる入力への複製、オフライン再起動を再検証。保存した生成ソースを配置内でも開き、σXが40であることを再起動の前後に読み取った。配置内の図は保存版の入力から初期化し、独立窓でメモに固定した状態とは別に扱う。
- 自由配置。主画面、別位置のPDF、Web、メモ、生成図の計5面で確認。タブをドラッグして中央にまとめ、キーボードで選択した配置を適用し、最大化と復帰、配置の保存、リセットを実施。コマンド表示中と主画面最大化中は両ネイティブ面が非表示。パネル数にアプリ固有の上限は設けていない。実用上は画面と端末のメモリに依存する。
- [ライト](evidence/workspace-full.png)・[ダーク](evidence/workspace-dark.png)・[1024幅](evidence/workspace-compact.png)はアプリのウィンドウIDで取得。Webと図の本文を含む。Webと図は別セッションで、同じ資料を複数開いてもパネルごとに別の描画面を所有する。
- 追加試験は `node scripts/workspace.mjs --soak`。リセット後に主画面と同じメモの12タブを作成。登録数だけで終了すると配置の保存より先にアプリが閉じるため、構成変更時に配置を複製して即時保存し、試験でも保存済みグループの所属数13と再起動後の13件を照合した。
- Webの追加・解除50回、10回ごとの確認で削除後の子ビュー0、プロセス4、IPC購読5種各1、JSイベントリスナー458。主画面も作り直す試作ではワーキングセット合計が611228から829308 KiBまで増えた。主画面を維持する実装で598824 → 612020 → 608080 → 609744 → 608696 → 611416 KiB。外部Webサイトを長時間開いたままの挙動は個々のページに依存する。

### PDFと図の反復試験

EmbedPDF 2.15.1のReactフックは初期化中に閉じると、その後に完成したエンジンが後始末の対象から外れる。直接エンジンを使い、完了前に閉じた場合も文書を閉じて破棄するよう修正。古い検索・ページ移動の参照を外し、エンコーダーを1基に制限。Webと図はパネルを閉じる際にネイティブ面、タイマー、監視と購読を解除する。

Windows、Core i9-10920X、100%表示。PowerShellで `$env:INTARSIA_ROUNDS=120` を設定し `node scripts/perf.mjs`。資料ごとに1回の予熱後120回ずつ、約9分間、PDFを開き、文字を選択、読解ペインを閉じ、実生成済み図をローカルで開いて破棄した。10回ごとにCDPでホストのGCを実行し計測。複数の試験を並行実行した時間を含む。単位はms、中央値 / p95。

|PDF|初回表示|選択|ペイン閉鎖|図の再表示|
|---|---:|---:|---:|---:|
|3ページ|323 / 478|21 / 57|39 / 58|586.5 / 679|
|100ページ|1229.5 / 1734|80 / 147|132.5 / 249|594 / 690|

|PDF|全プロセスのワーキングセット KiB（予熱後 → 40 → 120回）|ホストJSヒープ bytes（40 → 120回）|DOMノード / JSリスナー|
|---|---|---|---|
|3ページ|734312 → 988448 → 995640|9491948 → 10142464|88 / 192|
|100ページ|987412 → 993936 → 997824|10175080 → 10543552|101 / 197|

全測定点でプロセス5、ipcMainリスナー7、ホストのIPC購読5系統各1。3ページ40回時のbackingStorageSizeは[修正前](evidence/memory-before.txt)の10483134から[修正後](evidence/memory-after.txt)の6199914 bytesへ低下。ワーキングセット全体は同条件で990784から988448 KiBで、大幅な削減は確認できない。初回水準には戻らずJSヒープも微増している。数時間から終日利用でのリークの有無は未判定。

通常の自動回収でも別プロファイルで検証した。PowerShellで `$env:INTARSIA_ROUNDS=60` として `node scripts/perf.mjs --natural-gc` を実行し、[約4分42秒、計120回の記録](evidence/memory-natural.txt)を取得。3ページでは初回755716、30回1086480、60回1085704 KiB。続く100ページは初回1091900、30回1076228、60回1090484 KiB。10回間隔の採取では後半の一方向の増加は見られなかった。強制回収ありの試験と別々に評価した。

最終ビルドでT07を繰り返した際、Resetの装飾用矢印を文字列に含めて検索したため試験が停止した。アクセシビリティツリー上のボタン名で特定するよう修正。配色変更後の点の色と画素、Reset後の数値は引き続き照合する。

## 個別に通った試験

- PASS　別フォルダーでpnpm 12.30.1を使用。既定の配置ではPDF表示時にReactのuseStateが失敗。nodeLinkerをhoistedに変更し、esbuildのビルドを許可。固定したlockfileで型検査、ビルド、入力生成、Electron統合試験を確認。

- PASS　型検査、Viteビルド、node --test tests/quote.test.mjs tests/widget.test.mjs tests/agent.test.mjs の9件。ビルドにはcryptoの外部化とチャンクサイズの警告あり。
- PASS　Playwright + Electron。実WebContentsViewにDOM Rangeを設定し、PDFはマウスで選択。ファイル選択には試験パスを使用し、削除確認はテストダブルで応答。未署名Windows版でも混在メモ、リンク、JSON、Markdown、バックアップから再起動してPDF描画と確認状態を検査。
- PASS　実Codexの翻訳、読解、図の生成と2回の変更。T07の指示には検査用DOM識別子と点群の固定条件を含めた。数値の正解はスクリプト側で照合。旧live0.png、live1.png、depth8.pngは先行試験。今回の証跡はt07-0〜2。

## 再監査

### 7229927の26項目を再点検した結果

Windowsで実装・試験・画面を照合し、[d3dd2c3](https://github.com/opddinx/intarsia/commit/d3dd2c3)で修正。以下の番号は計画の作業単位。各試験の入力、判定、個別の制限は下の同番号の節を参照。画面は1024×768と1440×900の明暗両テーマで撮影し、生成図は独立窓で確認した。

|項目|照合した実装|実行した試験と判定範囲|
|---|---|---|
|0.2、0.3、0.4|HeadlessPdf、WebContentsView、agent/client|pdf-compare、dock、agent.test、scope --live。公式例の1文字通知は再度タイムアウト。Dockviewは比較用、ACPの未認証経路はテストダブル。|
|1.1、1.2、1.3、1.4|renderer/main、HeadlessPdf、main/index|smoke --commands --pdf-nav --links --public を分けて実行。従来は分割復帰時に副面が0pxになることがあった。両ペインの保存値と再起動後の実位置を照合。最近の資料から再度開き、タブのドラッグとコマンドによる逆移動、端へのドロップ、最大化と復帰も確認。|
|2.1、2.2、2.3、2.4|main/anchors、main/index、renderer/main|recovery、smoke --notes --excerpt --repair。移行前コピーを新設しv1の破損配置文字列を含む原データとintegrity_checkを照合。マーカー件数、部分引用、誤ったPDFの拒否と移動後の復帰を検査。|
|3.1、3.2、3.5|agent/client、renderer/main|smoke --probe --reading、history、answers。実接続を分けて実行。再接続、2資料と取消、保存済みの回答・数式と編集履歴を確認。|
|4.1、4.2、4.3、4.4、4.5|widgets/revisions、client、host、renderer/main|studio、isolation、smoke --figure、offline、smoke --action。並べ替えで深度61が43に戻る事象を再現。種類とIDで値を引き継ぎ、別の値25も保持。所属を変更すると起動ボタンが消え、戻すと再表示。固定図だけ削除不可。実Codexが提案したコマンドを編集し解除。|
|5.1、5.2、5.3、5.4、5.5|文献取込Worker、HeadlessPdf、renderer/main|library --live、smoke --outline。登録先、章節の折畳み、出典と候補、実提案、比較表、修正後の再起動を検査。自動照合できない参照は手動。|
|6.1、6.2|main/index、renderer/main、HeadlessPdf|portable、recovery、offline、stress、perf。削除取消では移行前コピーも保持し、確定時は削除。原本と書き出したバックアップを保持。性能は下表。|

上の26項目の表はd3dd2c3時点の記録。副ペインと自由配置の追加検証は冒頭を参照。

### 前回までの経緯

010ab62時点の判定を見直した。21de776で切り抜きの画素と再起動前の別入力への複製、37a7404でWebタブと引用位置、3bb3817で送信内容・回答・復元、77ab076でMCPと関係編集後の再起動、cd14ffaで変換中の入力を検査。計画の26項目を反映したc16e89cで再試験した。各項目のコミットは[計画](plan.md)を参照。CIは実Codex、公開サイト、OS固有のIMEを実行しない。Windows日本語IMEはローカルの追加試験で確認した。

### 26項目反映後の再試験

Windowsでc16e89cのT01〜T12を再実行した際、T06で行内式だけが描画されても検査を通過することが判明した。独立行の数式の区切りを修正し、保存した実回答と新しい実接続の7操作で再検証。KaTeXの表示数とエラーを検査し、portable.mjsにも模擬回答の復元試験を追加した。T07はResetのアイコンが先頭のSVGになり、配色検査が失敗した。点を含む図の描画色と画素を照合するよう変更し、新規プロファイルで生成から再試験した。T07の証跡は再試験分。T08はこの再試験のバックアップを使用した。下表は修正後の判定。

## 全条件との照合

|ID|判定|結果と残件|
|---|---|---|
|T01|PASS|smoke.mjsで2番目のJの範囲 (52,126)–(57,138) を確認。50/200/100%、90度ずつ4回、ペイン閉鎖とプロセス再起動後に四隅を比較し各軸2 CSS px以内。再起動時の差0。|
|T02|PASS|画像のドラッグ競合を解消。段・ページ境界の本文順とページ別範囲、回転時の逆変換と切り抜き画素と画像専用PDFの空文字を確認。|
|T03|PASS|--public でGitHubのrobots.txt選択と非表示時のフォーカス確認。ローカル記事でSPA履歴、再読込、PDF分割、最大化、タブごとの履歴、長い表と別オリジンiframeの切り抜きを検証。|
|T04|PASS|実記事の段落追加後にJへ復帰。複製と消失で保留し、元の段落へ手動再接続後も元のJを表示。|
|T05|PASS|--reading 実ACP応答前にPDFから記事へ切替。PDF単独、重複添付除外後のPDF＋Web、実送信ブロックと添付のダイジェスト一致、停止後の履歴件数を検査。|
|T06|PASS|--reading 同一段落で7操作。原文の式、100字以内、前提区別、[導出の仮定・数式](evidence/derivation.png)と投影直線を目視。単独比較は資料不足と回答。2件比較はT05。4文字を保存し編集、親回答と記事リンクを操作。[操作設定](evidence/preferences.png)を編集し再起動後の英語訳・20語の要約指示、補足の非表示と初期化を確認。設定試験は送信前まで。|
|T07|PASS|--figure 実Codexで[点群と楕円](evidence/t07-0.png)、[RMS](evidence/t07-1.png)、[配色とReset](evidence/t07-2.png)を順に生成。各版のソースは同名.js.txt。深度4/8のσと固定8点のRMS 1.119083、一定深度0を照合。構文エラーで版3を維持。版1に戻し、終了前に[Webの別の式](evidence/t07-web.png)へ複製。f=800の原版で40/20px、f=600の複製で深度4と8の横σは30と15px。scripts/offline.mjs にバックアップ先を渡して再起動し複製だけ深度8、原版4を確認。|
|T08|PASS|offline.mjs で混在メモ編集・図固定後にページ移動、再起動。サーバー停止中も保存抜粋、版、深度8、PDFスクロール814pxを復元。|
|T09|PASS|isolation.mjs 実記事の指示を翻訳として実ACPへ渡し、別セッション読取拒否、保存データ不変、図のHTTP・file拒否と受信0件、無限ループ停止を確認。[実CodexのMCP取得](evidence/mcp.png)を確認。別の送信ID、許可外の引用IDの保存を拒否し、許可内も提案のみ。|
|T10|PASS|Windows日本語IMEでHENKANN、Space、Enterを入力。[「変換」の確定](evidence/windows-ime.png)と未送信を確認。--screens --live とoffline.mjs --screensで1440/1024両テーマ、PDF200%、長い題名、Tab、Esc、Shift矢印、Chromiumの変換中にCtrl+Enterを押して未送信と入力保持を確認。reviewのwebは別描画の本文。|
|T11|PASS|--outline でPDF埋込目次、文字サイズによる候補、Web見出し、引用元PDFを確認。追加試験で図と別PDFの式を選択して直接接続。図・概念・引用・式へ順に種別を変更。確認と章節編集後にプロセスを再起動し、原文復帰と編集保持を確認。解除後も再起動して再出現0件。4種類の関係を同時に保存し、再起動後に引用・式・概念・図の順と確認済み2件、未確認2件を照合した。|
|T12|PASS|Windows・macOSのCIでv1→v3移行、破損配置隔離、確定保存後の強制終了、配置初期化、原本と保存コピーのハッシュ、拡張停止、未署名版、バックアップ再起動を確認。|

## 再現

READMEのビルド後、次の各コマンドを個別に実行する。実接続試験は既存のCodexログインと通信を使い、出力は毎回変わり得る。公開URL試験はGitHubのrobots.txtを読む。

```sh
node --test tests/quote.test.mjs tests/widget.test.mjs tests/agent.test.mjs
node scripts/smoke.mjs --outline --public --commands --links
node scripts/smoke.mjs --live --screens
node scripts/smoke.mjs --windows-ime
node scripts/smoke.mjs --preferences
node scripts/scope.mjs --live
node scripts/smoke.mjs --mcp
node scripts/smoke.mjs --reading
node scripts/smoke.mjs --figure
node scripts/offline.mjs "<--figure が表示する Offline test profile のパス>" --screens
node scripts/isolation.mjs
node scripts/recovery.mjs
node scripts/portable.mjs
node scripts/package.mjs --test
node scripts/dock.mjs
node scripts/smoke.mjs --pdf-nav --excerpt --repair --notes
node scripts/smoke.mjs --probe --mcp --action
node scripts/studio.mjs
node scripts/library.mjs --live
node scripts/stress.mjs
node scripts/perf.mjs
node scripts/workspace.mjs --soak
```

[画面記録](evidence/review)は1440×900と1024×768を両テーマで撮影。articleとtranslationの本文部分はPlaywrightが取得できない別のWebContentsViewで、本文画像はwebを参照。固定図は独立ウィンドウ。--windows-ime はWindowsの日本語IME、uv、ローカルPythonが必要。試験ウィンドウを前面にしてOSキー入力を行う。実行中はキーボードとマウスを操作しない。--screens は別途CDPのInput.imeSetCompositionと合成イベントを併用。T09の権限試験はアプリが公開する経路に限り、外部ACPプロセスの全システムコールは監査していない。

## 性能（d3dd2c3時点）

Windows、Core i9-10920X、100%表示。d3dd2c3のビルドで各1回の予熱後に20回ずつ実行。単位はms、各欄は中央値 / p95。初回表示は開くボタンから1ページ目画像のデコードまで。選択はマウス解放からペインの引用表示まで。図は保存済み実生成ソースのローカル再表示。ネットワーク待ちは含まない。

|PDF|初回表示|選択|ペイン閉鎖|図の再表示|
|---|---:|---:|---:|---:|
|3ページ|319 / 444|17.5 / 62|40 / 62|589.5 / 672|
|100ページ|1167.5 / 1660|91 / 139|123.5 / 264|623 / 681|

100ページの初回中央値は見出し抽出の分割前に1897ms。20回の開閉前・10回・20回のElectron全プロセスのワーキングセット合計は3ページで752816 → 952284 → 1029628 KiB、続けて100ページで1053456 → 1087248 → 1092372 KiB。全測定点でプロセス5、ipcMainリスナー7、ホストのIPC購読は5系統各1。メモリは初回水準には戻らず、長期の増加傾向は未確定。全React購読は未計測。一部は別プロファイルの負荷試験と並行した。AppBridge導入前の図再表示の中央値402.5/370.5msに比べ起動負荷が増えた。

## 範囲外と制限

[先行検証](decisions/000-p0-progress.md)は当時の記録。PDF比較は初回表示の測定終点が異なる。Zoteroはファイル取込と項目リンクに対応し、同期は対象外。署名、再配布条件の最終確認は未完了。macOSはCI上の検証で、実機での実Codex、外部サイト、OS固有の日本語入力は未確認。公開配布は保留。

## 計画別の検証記録

### 0.2

Windows、100%、3ページ、各1回。node scripts/pdf-compare.mjs は先行比較の .local/ext-apps/examples/pdf-server/dist/mcp-app.html を使用。公式例2.2.0（pdfjs-dist 5.4.530）の実ビューに初期化とバイト取得のみテストホストで応答。初回テキスト層1498ms、左列2番目のJはDOM Range設定43ms、2500ms待っても選択通知なし。mcp-app.ts のselectionchangeは3文字以上に限定。単一レイヤーのためページ越え不可、往復後選択なし。矩形切り抜き・回転ボタンなし、回転指定の3ページも612×792。Electron全体628944 KiB。短い選択通知、連続表示と座標保存、矩形・回転UIの追加が必要。EmbedPDF 2.15.1は初回画像618ms、ドラッグ解放から引用26ms、594316 KiB。回転の逆変換はホストで補い境界と復帰をT01/T02で確認。初回の計測終点は異なる。公式例とEmbedPDFのMITには著作権・許諾文、PDF.jsのApache-2.0にはライセンス・該当NOTICE・変更表示を維持。公式例は配布せず、PDFiumとフォントの個別表示確認は配布前に残る。

### 0.3

Windowsで node scripts/dock.mjs を実行。比較用にDockview 8.11.1を実ホストで起動。横分割と幅712→512px、モーダルと別タブでネイティブ面の可視・フォーカスが共にfalse。復帰とSPA移動後に左段2番目のJをDOM Rangeで取得しURLを確認。製品の自由配置とは別試験。

### 0.4

node --test tests/agent.test.mjs は認証不要の別プロセスで同じACPクライアントに画像・本文、別セッション拒否、単発許可、再利用拒否、取消を通した。node scripts/scope.mjs --live で実Codexが許可抜粋の前文からcyanを取得。実テキストと取消はT05、画像はT07、範囲外拒否はT09参照。

### 1.1

Windowsで node scripts/smoke.mjs --commands を実行。実記事側とホスト側のCtrl+K、Esc、URL検索後のEnterとフォーカスを確認。[コマンド画面](evidence/commands.png)でWeb面との重なりを確認。OSタイトルバー、タブ、初回と復元、両テーマ・設定はT01/T10と設定試験参照。

### 1.2

Windows node scripts/smoke.mjs --pdf-nav でFileを含むドロップイベントから3ページを開き、[全文検索の強調](evidence/pdf-search.png)、前の位置、内部リンク、戻る・進むの順に2→1→2→1→2を確認。ファイル選択、資料タブ、矩形と目次はT01/T02/T11。

### 1.3

Windows node scripts/smoke.mjs --links --public。HTTP接続を切断し再試行で復帰、ページ内検索1件、ネイティブクリックで[リンク先確認](evidence/pdf-link.png)後にpaper.pdfを別タブで描画。T03の公開URLも成功。PDF取込は拡張子.pdfの直接リンクを対象とし、Cookieやリダイレクトが必要な配信は対象外。

### 1.4

Windows node scripts/smoke.mjs --pdf-nav --outline。同じPDFの左右分割を上下に変更して入替・固定。[独立位置](evidence/split.png)200pxと900px、上下逆順を再起動後にも照合し分割解除。別資料はT03でWeb＋PDF。2cc4b00でWeb副面とDockviewの自由配置を追加。

### 2.1

SQLite v3で従来のrecordsを保持し、書き込みと同一トランザクションでanchorsとassetsに版・ページ別矩形・引用・画像を登録。本文はWeb選択時にローカルでSHA-256にし、本文全体を保存しない。旧Web引用はlegacy版として明示。Windows node scripts/recovery.mjs でv1→v3の既存PDF矩形[2,4,5,9]とWeb引用、強制終了後の復旧を検査。--outlineも成功。

### 2.2

Windows node scripts/smoke.mjs --notes で[同じ位置の2件](evidence/notes.png)を集約。固定、削除で1件、取消後2件、余白クリックで順に表示。矩形操作面にクリックを奪われたため重なり順を修正。資料一覧から原文へ移動。追従はT08。

### 2.3

Windows node scripts/smoke.mjs --excerpt。リンク付きの式を同じメモへ追加し、[式だけを部分引用](evidence/excerpt.png)して保存値、見出し経路とリンクを照合。原文全体への復帰と参照解除も確認。T02/T08の画像と混在メモ、2.1の復旧試験と併用。保存中の古い完了通知で最新の未保存表示を上書きしない。

### 2.4

Windows node scripts/smoke.mjs --repair。別PDFを拒否し、同じ内容で名前と場所が異なるPDFを指定。画像と現行の回転を保持し復元後も(37,53)–(290,73)。T04で重複、消失、段落への再接続と元引用を確認。切断時は保存抜粋から位置の選び直しを開始できる。

### 3.1

Windows node scripts/smoke.mjs --probe --live で実Codexへ2回[再接続](evidence/agent-status.png)し、各セッションのACP v1と画像対応表示、続く実送信応答を確認。進行と権限判断は選択時のみ詳細表示し、本文・認証情報は記録しない。キャンセルは初期接続中も子プロセスに伝達。

### 3.2

Windows --reading。PDFを固定し、Webで訳を選んでもPDFが残り2件。解除して重複追加・除外後の[2資料のプレビュー](evidence/attachments.png)とACPブロックのSHA-256を照合。応答前の切替と停止後の件数もT05 PASS。分割時は他ペインの直近選択を明示添付できる。

### 3.5

Windows --reading 実Codexの7操作と4文字の再選択・親回答への移動を確認。node scripts/history.mjs <読解プロファイル> は保存済み実回答のDBを一時フォルダーへコピーし、[人手編集の履歴](evidence/history.png)、再起動、原回答への復帰、編集版の保持を検査。

### 4.1

Windows node scripts/studio.mjs で新規図の仮表示、適用、[42→43のソース差分](evidence/diff.png)、外部importのビルド拒否と旧表示42の維持を確認。diff 9.0.0、esbuildのメモリ内ビルド、DOM/SVG/Canvasに限定。実Codexの専用proposalsディレクトリは隔離保証に含めない。

### 4.2

WindowsでMCP Apps SDKのAppBridgeとAppを隔離フレーム間で接続。studio.mjs が42→57の状態通知を検査。offline.mjs で実生成図の入力・復元、T08 814px。出典移動はホストの出典ボタンから実行。esbuildの動的require代替を無効にしてisolation.mjsのHTTP・file・Node・停止・直前版保持を再確認。画面破棄時はpagehideで接続解除。

### 4.3

Windows studio.mjs。外部import拒否後に手でソースを直し、初期値を42→43へ変更した図を仮表示。操作値61の引継ぎと適用・版1ソースへの復帰を確認。新版ではrangeとcheckboxの種類とID（なければname、最後に位置）を版付きで保存。旧配列の復元は型と位置を使用する。

### 4.4

Windows studio.mjsで図の保存先を資料→研究コレクション→共通へ切替えDB照合。無効化で起動ボタン消失、有効化後に復帰、削除確認で保存件数0。固定メモを参照する図は削除不可。複製の入力分離はT07。

### 4.5

Windows node scripts/smoke.mjs --action。実Codexに[仮定確認](evidence/action.png)を提案させ、強調指定を確認、指示を修正して保存。標準と同じ選択メニュー・Ctrl+Kから実行し、削除して消失を検証。追加操作は指示の準備と既存の原文復帰に限定し、送信は手動。

### 5.1

Windows node scripts/library.mjsでURL、DOI、BibTeX、Zotero CSL JSONを[幾何コレクション](evidence/library.png)へ登録し変換後のDOIとZotero復帰URIを検査。bibtex-parse-jsは導入時に旧テスト依存を含む560パッケージが追加されるため撤回。Citation.js 0.9.0をWeb Workerで使用。Zoteroは項目キーがある場合のリンク保存・コピーまで。

### 5.2

Windows npm run fixtures と node scripts/library.mjs。埋込目次なしの[番号付き章節](evidence/tree.png)で12ptの1.1を章1の子として検出。親を閉じて第2章だけ残ることを確認し、再展開して見出しを編集。Web h1–h6と埋込目次は同じ階層表示。

### 5.3

Windows library.mjs でEmbedPDFの文字と矩形から図表・式・引用候補を抽出。引用元のファイル名と式番号から[3候補](evidence/refs.png)を提示し、選んだp.1のCovariance行と引用元を未確認で保存。自動照合はファイル名等が明示されたPDFを中心に実装し、その他はT11の手動接続を併用。

### 5.4

Windows library.mjs --live。利用者が選んだ出典2件から実Codexが[関係と理由を提案](evidence/proposal.png)。採用後も確認操作までは未確認。前提、導出、主張と根拠、支持・反証等を手動と同じ選択肢に制限。

### 5.5

Windows library.mjs --live で文献内表示に他文献の辺が混入しないこと、文献間の[比較表](evidence/comparison.png)に引用元、式、関係とメモが並ぶことを確認。対応先をクリックしてPDFの強調と関係図の選択を検査。

### 6.1

Windows portable.mjs。実生成済みソースの版・入力・ビルド結果がfigures.jsonに含まれること、取消、テスト専用プロファイルだけを削除し原本・別バックアップ保持を照合。確認ダイアログ応答はテストダブル。recovery.mjsの異常終了・拡張停止と、offline.mjsの復元を併用。

### 6.2

Windows perf.mjs の最新計測は自由配置と連続使用の節を参照。ビルド済みの直近の図とSDKを再利用し、回答のMarkdown再描画を抑制。stress.mjs で3資料の切替12回172.5/301ms、連続ドラッグ20回99.5/139ms、[2万字のメモ](evidence/stress.png)の更新とDB照合20回55/93ms（中央値/p95）。購読増加と残存プロセス増加は観測せず。
