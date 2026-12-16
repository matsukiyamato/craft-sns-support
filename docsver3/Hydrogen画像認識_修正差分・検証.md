# 匠つむぎ — Hydrogen画像認識反映・変更差分
2026-12-16。前版AI統合パッケージに対する限定変更。
画像認識は Gemini 4 Hydrogen (`gemini-4-hydrogen`)、日本語・英語の生成・再生成は Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)。画像認識のモデル選定は2026-12-16のチーム決定（ユーザー共有）。文章生成モデルは前版を維持。

## 改訂内容

|資料|旧版→新版|変更内容|
|---|---|---|
| 要件定義書ver3.2.md | 要件定義書ver3.3.md | FR-02の使用モデルをチーム決定として確定 |
| 技術選定書_地域AI_v0.4.md | 技術選定書_地域AI_v0.5.md | `GEMINI_RECOGNITION_MODEL=gemini-4-hydrogen` と `GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite` をサーバー側で分離する設計案 |
| API設計書_v0.5.md | API設計書_v0.6.md | `GEMINI_RECOGNITION_MODEL=gemini-4-hydrogen` と `GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite` をサーバー側で分離する設計案 |
| AI設計統合契約_v0.1.md | AI設計統合契約_v0.2.md | 処理別モデル契約・受入計画 |
| gemini-prompt-design.md | gemini-prompt-design.md | モデル選定・認識プロンプト・枠の分離 |
| E-R図_v0.3.md | E-R図_v0.4.md | ER-14の5項目と認識状態は維持 |
| システム構成図_v0.3.md | システム構成図_v0.4.md | `GEMINI_RECOGNITION_MODEL=gemini-4-hydrogen` と `GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite` をサーバー側で分離する設計案 |
| セキュリティ設計書_v0.3.md | セキュリティ設計書_v0.4.md | `GEMINI_RECOGNITION_MODEL=gemini-4-hydrogen` と `GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite` をサーバー側で分離する設計案 |
| テーブル定義書_v0.3.md | テーブル定義書_v0.4.md | D6/M6は実プロジェクトとモデル別の枠を予約し、共有枠がある場合も同時に予約する |
| テーブル設計図_v0.3.md | テーブル設計図_v0.4.md | D6/M6は実プロジェクトとモデル別の枠を予約し、共有枠がある場合も同時に予約する |
| データフロー図_v0.3.md | データフロー図_v0.4.md | P4→P8はHydrogenの枠要求、P5→P8はFlash-Liteの枠要求 |
| 機能設計書_v0.3.md | 機能設計書_v0.4.md | F06=Hydrogenによる1枚ずつの5項目抽出 |
| 画面設計書_v0.3.md | 画面設計書_v0.4.md | S06でHydrogenの画像認識進捗を表示、枠不足時は既存エラー領域で案内 |
| 画面遷移図_v0.3.md | 画面遷移図_v0.4.md | T-026〜028のAPI16はHydrogen |

## 検証結果
- SQLブロック24件は前版と完全一致。SQLite 3.46.1で再実行し23テーブル・146カラム・27FK、integrity_check=ok、foreign_key_check=0。
- APIのメソッド・パス（重複見出しを除く31件）を前版と比較し一致。画面設計の参照ハッシュ16件一致。
- モック、文体ルール2件、回答済み質問票はバイト一致。
- 合成データのモデル別RPD枠を16/400として、Hydrogen 10回予約成功、追加7回拒否、Flash-Lite 10回予約成功、両枠が独立することをSQLite条件付きUPDATEで確認（実M6/M7未実装、実枠ではない）。
- 画面・遷移・画面項目IDの集合を前版と比較し一致。画面遷移図の参照ハッシュも一致。
- HY-T01〜06は計画であり未実施。実AI、実機、SDK互換、無料枠実測、精度、Mermaid描画、アプリテスト未実施。

## 利用量と残確認
旧v0.11の2026-12-03記録例：Hydrogen 5 RPM / 250,000 TPM / 20 RPD、Flash-Lite 15 RPM / 250,000 TPM / 500 RPD。Hydrogenの各担当者の現行枠は未確認。例の20 RPDなら写真10枚を2投稿で使い切る（失敗なし・他利用なし・余裕なし）。80%安全上限を例にすると16回で10枚投稿は1件＋6枚。5 RPMの場合は逐次実行でも間隔制御が必要。日本語・英語の生成は別のFlash-Lite枠で、最大10枚・両SNS・日英初回・再生成各3回でHydrogen 10回＋Flash-Lite 10回。実設定はAI Studioの当該無料プロジェクトで確認し、枠未設定時503 LIMIT_CONFIG_REQUIRED、枠不足時429 QUOTA_EXCEEDED。既存成功画像を保持し、全画像完了前は文章生成不可。

## 設計判断・制限
- 画像認識モデルは今回のチーム決定として扱う。日英生成モデルは変更指示がないため維持。設定変数名、モデル別枠のサービス層契約、low思考設定、80%の例は設計提案。
- 非AIの未決事項、追加指示UI・英語直接入力・Undo・工芸編集等は前版の承認状態を維持。旧版の過去検証記録は更新していない。
- Google公式確認先： https://aistudio.google.com/docs/models/gemini-4-hydrogen 、 https://aistudio.google.com/docs/rate-limits 。プロジェクトの実枠は各自確認。
