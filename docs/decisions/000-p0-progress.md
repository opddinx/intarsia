# P0 統合検証の途中記録

## 再開後の追加検証

引用解決の独立モジュール `packages/reader-web/quote.mjs` を追加した。`node --test tests/quote.test.mjs` は4件PASS。段落挿入後の移動、同じ前後文ごとの複製による保留、引用消失、DOMと同じUTF-16オフセットを確認した。UIには未接続であり、T04の統合合格ではない。pnpm workspace定義も追加したが、pnpmによるlockfile生成・互換性検証はまだ行っていない。型検査と差分検査はPASS。P0の完了条件とT01〜T12の判定は変更していない。

2026-12-20、Windows、Node 22.16.0、Electron 45.8.2。P0は未完了。P1以降には進んでいない。

## 確認できた経路

- `npm run typecheck`：PASS。TypeScript strict。
- `npm run build`：PASS。Viteでローカル資産を生成。大きいchunkとcrypto外部化の警告が残る。
- `npm run fixtures`：PASS。自作3ページ、2段組、繰り返しJ、90度回転のPDFと自作記事を再生成。
- `node scripts/smoke.mjs`：PASS（限定）。Electron起動、実WebContentsViewで記事を開く、DOM Rangeで2番目のJを選ぶ、preload経由でDockviewに渡す。マウスドラッグの検証ではない。ファイルダイアログだけ試験内で置換。
- `node scripts/acp-probe.mjs`：PASS（実接続）。codex-acp 2.16.1の初期化、セッション作成、自作の短いテキストへの応答終了を確認。画像、MCP、キャンセル、GUI生成は未検証。権限要求は全拒否。
- EmbedPDF Drop-in 2.15.1で自作PDFの描画を画像で確認。WASMのCDN既定値はCSPに拒否されたためローカル同梱へ変更。worker無効の比較構成。外部フォント無効。

## 画面確認と残る不具合

`docs/evidence/p0-initial.png`、`p0-pdf.png`、`p0-web-selection.png`。最後の画像ではPlaywrightのページ撮影にネイティブWebContentsViewが含まれない。Web画面全体の証跡としては不十分。実Windows画面では初回画面のみ確認済み。

Dockviewを明示したlightテーマに修正。PDFの既製UIはホストとツールバーが重複し、スタンプmanifestのCDN要求もCSPで拒否される。製品用のUIは未完成。メモ入力はまだ保存されない。

## 候補比較は未完了

公式PDF Serverは `.local/ext-apps` に比較用として取得。参照コミット `26ea01ca58813901c7af92a801b7752ca4ef8537`、対象 `examples/pdf-server`、MIT。既存のMCP Apps資源・ツール連携が前提で、比較用ホストへの接続が必要。まだ実行比較をしていないため採否を決定していない。EmbedPDF Headless版も未検証。比較コードと取得ソースは製品バンドルに含めない。

再開位置：0.1のpnpm workspace・試験整備、0.2の両候補による同入力の選択座標・復帰比較。0.3の分割・リサイズ・モーダル・SPA・フォーカス、0.4の画像・MCP・停止・拒否、0.5の実生成・修正・復帰・隔離は残る。0.6の最終採用記録はこれらの後に確定する。

T01〜T12は全件NOT RUN（全受け入れ条件を満たす試験は未実行）。実接続の短い応答成功をT07のGUI生成成功とは扱わない。macOS、配布版、バックアップ、異常終了復旧、負荷測定も未検証。リリース不可。
