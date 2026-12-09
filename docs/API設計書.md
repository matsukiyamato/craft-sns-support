# API設計書（匠つむぎ）

- バージョン：0.2（基本設計ドラフト）
- 基準文書：要件定義書 v3.0（2026年12月9日、基本設計への引継ぎ版）
- 技術前提：Python + FastAPI + Uvicorn、SQLite + SQLAlchemy、REST/JSON、画像は multipart/form-data（技術選定書 v0.2 の API 初期案を拡張）
- 未決定事項は要件定義書12章の ID（U01〜U17）に対応づけて「仮置き」と明記する。仮置きの値はチーム確定後に差し替える
- 改訂メモ（0.2、2026年12月9日）：レビュー・修正を5サイクル実施した。要件網羅性（写真の合計容量、二重実行 409 と AI サービス不可 503 のエラー追加、最終確認の検証内容の明確化）、内部整合性（recognition_confirmed のデータモデル追加と無効化規則、エラーコードと本文の対応づけ、投稿オブジェクトと同意キーの定義、状態遷移トリガーの明記）、サーバー側検証とセキュリティ（画像系 API の所有権検証、翻訳時の同意・無料枠検証、ログ出力ルール、セッション破棄）、技術整合（GET /health の追加、技術選定書の初期案からの変更点の明記、利用枠の原子的検証）、未決定事項 U01〜U17 の対応表の完成。詳細は api-design-loops-2026-12-09.md を参照

## 1. 共通ルール

### 1.1 ベース
- ベースパス：`/api/v1`
- リクエスト／レスポンスは JSON（画像アップロードのみ multipart/form-data）
- 文字コードは UTF-8、日時は ISO 8601（例：2026-12-09T15:00:00+09:00）

### 1.2 認証
- ログインでサーバー側セッションを発行し、HttpOnly Cookie で保持する（技術選定書の推奨方式、U11 で確定）。Cookie の SameSite 属性、セッションの有効期限、CSRF 対策の方式も U11 で確定する（技術選定書3.4の設計項目）
- 認証が必要なエンドポイントで未ログインの場合は `401 UNAUTHORIZED`
- 他ユーザーのデータへのアクセスは存在自体を隠すため `404 NOT_FOUND` を返す（FR-06 受け入れ基準：他のユーザーの下書きは見えない）
- 実動作版はフロントと API の同一オリジン配信を推奨構成とする。開発時に別オリジンになる場合は、Cookie を伴うリクエストのため CORS で credentials を許可する設定が必要になる（技術選定書4.1）

### 1.3 エラー形式
すべてのエラーは次の形式で返す。

```json
{
  "error": {
    "code": "PHOTO_LIMIT_EXCEEDED",
    "message": "写真は最大10枚まで登録できます。",
    "details": {}
  }
}
```

- `code` は機械可読な固定文字列（7章の一覧）、`message` は利用者に表示できる日本語文
- FastAPI（Pydantic）標準のバリデーションエラーも、この共通形式に変換して返す（実装上の注意）
- AI 処理の失敗でも、入力済みの写真・概要はサーバーに保持され、エラーで失われない（要件：エラー時の扱い）

### 1.4 ID と所有権
- 投稿（post）、写真（image）は UUID 文字列を ID とする
- すべての投稿・写真 API はログイン中ユーザーの所有データだけを対象とする。写真を直接指定する API（削除・認識・認識結果の修正）でも、写真が属する投稿の所有者をサーバー側で検証し、他ユーザーの写真は `404 NOT_FOUND` とする

### 1.5 ログ
- サーバーログには、ユーザー名・パスワード・APIキー・投稿本文・写真データ・工芸品情報の平文を出力しない（要件6章 セキュリティ、技術選定書7章）

## 2. データモデル概要

技術選定書 v0.2 のデータモデル案を、要件 v3.0 の管理項目（10.2）に合わせて整理した。

| テーブル | 主な項目 | 備考 |
| --- | --- | --- |
| users | id、username（一意）、password_hash（Argon2id）、craft_id、created_at | 工芸は登録時に1種必須選択（FR-08） |
| sessions | id（セッション識別子のハッシュ）、user_id、expires_at | サーバー側セッション（技術選定書のデータモデル案に合わせ、識別子そのものではなくハッシュを保存する） |
| crafts | id（mino／kutani／tokoname）、name、en_name | 3種固定のマスタ |
| craft_info | craft_id、lang（ja／en）、20項目の各フィールド、source_name、source_ref、source_url、verified_date、image_license | 日英20項目（FR-09）。DB内暗号化の対象・方式は U10 |
| posts | id、user_id、craft_id、sns_targets（instagram／facebook の配列）、summary、consents（4項目の真偽）、recognition_confirmed、status、self_posted、created_at、updated_at | 状態は DRAFT／REVIEW_REQUIRED／CONFIRMED／EXPORTED（EXPORTED は U03・U08 で確定） |
| post_images | id、post_id、file_path、original_name、size_bytes、mime、sort_order、recognition_status | 元画像を保存（FR-01）。保存先・削除時期は U12 |
| recognitions | image_id、field（種類／色彩／形状／模様／質感）、ai_value、user_value | AI抽出値とユーザー修正値を区別して保存（FR-02） |
| post_texts | post_id、sns、lang、body、hashtags、needs_retranslation、confirmed | SNS別・言語別に保持（FR-03／04／05） |
| ai_usage | user_id、post_id、kind（recognize／generate／generate_en）、created_at | 再生成回数と無料枠の集計用。再起動後も制限を維持するため DB に記録する |

## 3. エンドポイント一覧

| # | メソッドとパス | 内容 | 対応 FR |
| --- | --- | --- | --- |
| 0 | GET /health | 稼働確認（認証不要） | ― |
| 1 | POST /api/v1/auth/register | ユーザー登録（工芸必須選択） | FR-08 |
| 2 | POST /api/v1/auth/login | ログイン | FR-08 |
| 3 | POST /api/v1/auth/logout | ログアウト | FR-08 |
| 4 | GET /api/v1/auth/me | 自分の情報（ユーザー名・選択工芸） | FR-08 |
| 5 | DELETE /api/v1/auth/account | アカウント削除（下書き・履歴も削除） | FR-08 |
| 6 | GET /api/v1/crafts | 工芸3種の一覧 | FR-09 |
| 7 | GET /api/v1/crafts/{craft_id}?lang=ja / en | 工芸品情報（20項目、日英） | FR-09 |
| 8 | POST /api/v1/posts | 投稿（下書き）の作成 | FR-01／06 |
| 9 | GET /api/v1/posts | 自分の履歴一覧（検索・絞り込み） | FR-06 |
| 10 | GET /api/v1/posts/{post_id} | 投稿の詳細 | FR-06 |
| 11 | PATCH /api/v1/posts/{post_id} | 投稿先・概要・同意の更新 | FR-01 |
| 12 | DELETE /api/v1/posts/{post_id} | 投稿の削除 | FR-06 |
| 13 | POST /api/v1/posts/{post_id}/images | 写真のアップロード（複数可） | FR-01 |
| 14 | PATCH /api/v1/posts/{post_id}/images/order | 写真の並べ替え | FR-01 |
| 15 | DELETE /api/v1/images/{image_id} | 写真の削除 | FR-01 |
| 16 | POST /api/v1/images/{image_id}/recognize | 写真1枚の画像認識 | FR-02 |
| 17 | PATCH /api/v1/images/{image_id}/recognition | 認識結果の項目修正 | FR-02 |
| 18 | POST /api/v1/posts/{post_id}/recognition/confirm | 認識結果の本人確認（生成の前提） | FR-02 |
| 19 | POST /api/v1/posts/{post_id}/generate | 日本語投稿文の生成・再生成（SNS別） | FR-03 |
| 20 | POST /api/v1/posts/{post_id}/translate | 英語投稿文の生成・再生成（SNS別） | FR-04 |
| 21 | PATCH /api/v1/posts/{post_id}/texts/{sns} | 本文・ハッシュタグの手動編集 | FR-05 |
| 22 | POST /api/v1/posts/{post_id}/confirm | 最終確認して確認済み保存 | FR-05 |
| 23 | POST /api/v1/posts/{post_id}/self-posted | 投稿済み（自己申告）の記録・解除 | FR-06 |

技術選定書6章の API 初期案からの変更点：初期案では画像アップロード（POST /api/v1/images）と生成・翻訳（POST /api/v1/generate、/api/v1/translate）が投稿と独立したパスだったが、本設計では対象の投稿をパスで明示するため、すべて posts 配下に統合した。API 契約の最終確定は U14 で行う。

## 4. エンドポイント詳細

### 4.1 認証（FR-08）

#### POST /api/v1/auth/register
リクエスト：

```json
{ "username": "tokoname_kobo", "password": "********", "password_confirm": "********", "craft_id": "tokoname" }
```

- 拒否はすべて `422` とし、理由ごとにコードを分ける：ユーザー名の重複は `USERNAME_TAKEN`、工芸未選択は `CRAFT_NOT_SELECTED`、確認パスワードの不一致は `VALIDATION_ERROR`（受け入れ基準 FR-08）
- パスワードは Argon2id でハッシュ化して保存する。長さ・文字種の規則は U11 で確定（仮置き：8文字以上）
- レスポンス `201`：`{ "id": "...", "username": "...", "craft_id": "tokoname" }`（登録直後の自動ログインは行わない仮置きとし、U11 の認証方式の確定時にあわせて見直す）

#### POST /api/v1/auth/login
- リクエスト：`{ "username": "...", "password": "..." }`
- 成功 `200`：セッション Cookie を発行し、ユーザー情報と選択工芸を返す
- 失敗 `401 INVALID_CREDENTIALS`（ユーザー名とパスワードのどちらが違うかは明かさない）

#### POST /api/v1/auth/logout
- セッションを破棄する。`204`

#### DELETE /api/v1/auth/account
- 本人のセッションでのみ実行可。下書き・履歴・写真ファイルもあわせて削除し、本人のセッションもすべて破棄する（FR-08）
- 削除時の再認証（パスワード再入力）の要否は U11

### 4.2 工芸品情報（FR-09）

#### GET /api/v1/crafts
- 3種の一覧（id、名称、英語名称、産地、代表画像URL、短い説明）。登録画面の選択肢にも使う（認証不要）

#### GET /api/v1/crafts/{craft_id}?lang=ja
レスポンス（項目は10.1の20項目。値は暗号化を復号した平文で返す。暗号化は保存時の話で API 契約には影響しない）：

```json
{
  "craft_id": "mino",
  "lang": "ja",
  "name": "美濃焼",
  "reading": "みのやき",
  "region": "岐阜県（多治見市・土岐市・瑞浪市・可児市）",
  "overview": "…",
  "image_url": "…",
  "history": "…",
  "features": "…",
  "styles": ["志野", "織部", "黄瀬戸", "瀬戸黒", "御深井"],
  "materials": "…",
  "techniques": "…",
  "glaze_decoration": "…",
  "representative_products": "…",
  "usage": "…",
  "care": "…",
  "cultural_background": "…",
  "designation": "…",
  "glossary": [{ "term": "…", "description": "…" }],
  "keywords": ["…"],
  "source": { "name": "…", "ref": "…", "url": "…", "verified_date": "2026-12-09", "image_license": "…" }
}
```

- 工芸品情報は一般に公開される情報であり個人情報を含まないため、一覧・詳細とも認証不要とする
- 歴史（history）と特徴（features）は必須項目とし、原材料（materials）は書ける範囲で登録する（10.1）。未登録の項目は `null` で返し、画面側は非表示または空欄とする（必須・任意の最終区分は U02）
- 編集・登録用の API は初期版に含めない（初期データはサーバー側で投入。利用者の修正・追加の範囲は U02 で確定後に追加する）

### 4.3 投稿と写真（FR-01／06）

投稿オブジェクト（作成・詳細・更新の各レスポンスで返す共通形式）：
- 基本情報：id、craft_id、sns_targets、summary、status、self_posted、recognition_confirmed、created_at、updated_at
- consents：外部AI送信同意の4項目をキーとする真偽値。キーは send_to_external_ai（外部AIへの送信の理解）、free_tier_data_use（無料枠でのデータ利用の理解）、image_usage_rights（写真の使用権限の確認）、no_personal_or_secret（個人情報・機密情報を含まないこと）
- images：写真の一覧（id、ファイル名、容量、表示順、recognition_status、認識結果の実効値）と合計容量（total_size_bytes）
- texts：SNS別・言語別の本文・ハッシュタグ・needs_retranslation・confirmed と、再生成の使用回数・残回数

#### POST /api/v1/posts
- 投稿先と概要を受けて下書きを作成する。工芸はアカウントの選択工芸を自動で紐づける
- 作成・更新の API は、利用者の明示的な保存操作に応じてクライアントが呼ぶ。サーバー側で自動保存はしない（FR-06：保存は手動とし、自動保存は設けない）
- リクエスト：`{ "sns_targets": ["instagram"], "summary": "…" }`（sns_targets は instagram／facebook の配列。両方は2要素）
- レスポンス `201`：投稿オブジェクト（status は DRAFT）

#### PATCH /api/v1/posts/{post_id}
- 投稿先・概要・同意（consents の4項目）の更新
- 投稿先を変更した場合は、新しい投稿先の制限で写真を再検証し、超過があれば `422 PHOTO_LIMIT_EXCEEDED` で変更を拒否する（FR-01：投稿先変更時は制限を再確認）
- 内容を編集した投稿が CONFIRMED だった場合は、status を REVIEW_REQUIRED へ戻し、本文の confirmed を解除する（FR-05）

#### POST /api/v1/posts/{post_id}/images（multipart/form-data）
- フィールド名 `files` で複数枚を同時アップロードできる
- サーバー側で形式（.jpg／.jpeg／.png、MIME と拡張子の両方）、容量、枚数を投稿先の制限で検証する
  - instagram のみ、または両方：1枚8MBまで・最大10枚
  - facebook のみ：1枚10MBまで・最大10枚
- 検証は Pillow で画像として開けることまで確認し、破損ファイルは `422 INVALID_IMAGE`
- 元画像をそのまま保存し、メタデータを DB に記録する。保存ファイル名はサーバー生成の ID を用い、利用者が付けたファイル名は表示用のメタデータとしてのみ保持し、保存パスには使わない（技術選定書5.1）。レスポンス `201`：追加された写真の一覧（id、ファイル名、容量、表示順、recognition_status＝pending）に加え、投稿の全写真の合計容量（total_size_bytes）を含める（FR-01：ファイル名・各画像の容量・合計容量を表示する）

#### PATCH /api/v1/posts/{post_id}/images/order
- リクエスト：`{ "image_ids": ["...", "..."] }`（新しい表示順の全量）
- 写真の順序が変わると生成済み内容との対応が変わるため、対象投稿の confirmed を解除する

#### DELETE /api/v1/images/{image_id}
- 写真とその認識結果を削除する。生成済みの場合は対象投稿の confirmed を解除する

### 4.4 画像認識（FR-02）

#### POST /api/v1/images/{image_id}/recognize
- 写真1枚を Gemini で認識する（複数枚はクライアントが1枚ずつ順に呼ぶ。画面 S06 の進捗表示に対応）
- 前提：対象投稿の同意4項目がすべて true でない場合は `422 CONSENT_REQUIRED`
- 処理中は recognition_status＝processing、成功で success、失敗で failed（手動再試行可。自動再試行はしない）。Gemini 側の処理に失敗した場合は `502 AI_GENERATION_FAILED` を返し、写真の状態は failed とする（入力済みの写真は保持される）
- レスポンス：認識結果の5項目（種類・色彩・形状・模様・質感）の ai_value
- 認識の使用量を ai_usage に記録する

#### PATCH /api/v1/images/{image_id}/recognition
- リクエスト：`{ "fields": { "color": "深い緑色", "shape": "角皿" } }`（項目単位の修正）
- ai_value は変更せず、user_value として別に保存する。生成に使う実効値は user_value があればそちらを優先する。レスポンスには修正後の認識結果（ai_value、user_value、実効値）を返し、対象投稿の recognition_confirmed は false に戻す
- 写真を差し替えた場合は認識結果を無効化する（recognition_status＝invalidated）。差し替えは写真の削除＋追加で表現する

#### POST /api/v1/posts/{post_id}/recognition/confirm
- 全写真の recognition_status が success で、かつ各写真に認識結果がある場合のみ成功する
- 未完了の写真があれば `422 RECOGNITION_INCOMPLETE` で、対象の写真 ID と理由を details に返す
- 成功すると投稿に recognition_confirmed＝true を記録する（生成 API の前提条件）
- 写真の追加・削除・並べ替え、または認識結果の修正があった場合は recognition_confirmed を false に戻す（生成前に、最新の写真と認識内容で再確認が必要）

### 4.5 投稿文の生成（FR-03／04）

#### POST /api/v1/posts/{post_id}/generate
リクエスト：`{ "sns": "instagram" }`（SNS ごとに呼ぶ）

サーバー側の検証（すべて満たさない場合は生成しない）：
1. 同意4項目がすべて true（不足時は `422 CONSENT_REQUIRED`）
2. 写真が1枚以上あり、全写真の認識が success かつ recognition_confirmed＝true（未認識・処理中・失敗・無効が1枚でもあれば `422 RECOGNITION_INCOMPLETE`。FR-02 の生成禁止ルール）
3. 再生成回数の上限に達していない（初回生成は回数に数えない。集計単位と上限値は U05、仮置き：投稿×SNS あたり再生成3回まで。到達時は `422 REGENERATION_LIMIT` を返し、AI は呼ばない）
4. 無料枠の利用量が上限内（到達時は `429 QUOTA_EXCEEDED` で処理を停止し、有料枠へは移行しない）

処理と結果：
- 認識結果（実効値）、概要、工芸品情報（FR-09）を材料に生成する。作品固有の未確認情報は生成しない
- 再生成で編集済みの本文・タグが上書きされる旨の確認は画面側で行い、API は成功時に上書きする（FR-03）
- 成功時：対象 SNS・日本語の本文とハッシュタグを同時に更新する（再生成時も同様に同時更新。FR-03）
- 日本語が更新されたら、対応する英語を needs_retranslation＝true にし、投稿の confirmed を解除する
- 失敗時：最後に成功した本文・タグを保持し、`502 AI_GENERATION_FAILED` を返す（手動再試行可）
- レスポンス：生成された本文・タグ、再生成の使用回数と残回数

#### POST /api/v1/posts/{post_id}/translate
リクエスト：`{ "sns": "instagram" }`

- 翻訳も外部 AI への送信を伴うため、同意4項目がすべて true であることと、無料枠の利用量が上限内であることを生成と同様に検証する（不足時は `422 CONSENT_REQUIRED`、到達時は `429 QUOTA_EXCEEDED`）
- 日本語本文が存在することが前提。なければ `422 TEXT_NOT_GENERATED`
- 成功時：英語本文と英語ハッシュタグを同時に更新し、needs_retranslation＝false に戻す。レスポンスには更新後の英語本文・ハッシュタグと needs_retranslation を含める
- 失敗時：日本語と最後に成功した英語を保持し、`502 AI_GENERATION_FAILED`
- 工芸の英語表記は Mino ware／Kutani ware／Tokoname ware を候補として統一する（正式表記は U06）

### 4.6 編集と最終確認（FR-05）

#### PATCH /api/v1/posts/{post_id}/texts/{sns}
- リクエスト：`{ "lang": "ja", "body": "…", "hashtags": ["#美濃焼"] }`（本文とタグは個別にも更新可）
- 手動編集は再生成回数に数えない
- 日本語本文を編集した場合は、対応する英語の needs_retranslation を true にする（FR-04：日本語が修正された場合は英語を再翻訳・再確認する）
- レスポンスには文字数・タグ数と制限超過の有無を含める（制限の正式値は U05。確定までは「上限未確定」として件数のみ返し、超過判定はしない）
- 編集した投稿が CONFIRMED だった場合は確認状態を解除する。一方の SNS だけ編集した場合の詳細は U08

#### POST /api/v1/posts/{post_id}/confirm
- リクエスト：`{ "final_checks": [true, true, true, true] }`（最終確認4項目）
- サーバー側で次をすべて検証する：全写真の認識完了、投稿先に含まれる全SNS分の日本語本文の存在、英語の再確認（英語本文が存在する場合は needs_retranslation が残っていないこと。英語が未生成の場合は対象外とする）、同意、最終確認4項目
- 不足があれば `422 CONFIRM_REQUIREMENTS_MISSING` で不足項目を details に列挙する
- 成功時：status を CONFIRMED にし、post_texts の confirmed を true にする

### 4.7 履歴（FR-06）

#### GET /api/v1/posts
- クエリ：`?sns=instagram&status=DRAFT&q=角皿`（SNS・状態の絞り込み、概要と日本語本文のキーワード検索）
- 自分の投稿のみ、更新日時の新しい順で返す。`limit`／`offset` クエリ（任意）でページングできる

#### GET /api/v1/posts/{post_id}
- 詳細：写真（合計容量を含む）、認識結果、SNS別・言語別の本文とタグ、状態、自己申告、再生成の残回数を含む

#### DELETE /api/v1/posts/{post_id}
- 投稿と写真ファイル・認識結果を削除する。SNS 上の実投稿は削除されない（画面にも明記する）

#### POST /api/v1/posts/{post_id}/self-posted
- リクエスト：`{ "self_posted": true }`。本人が実際に投稿したことの手動記録（FR-06）
- 状態（4種）との関係は U08 で確定するまでは、status とは独立したフラグとして扱う

## 5. 状態遷移

### 5.1 投稿（posts.status）
- DRAFT：作成直後、入力途中、認識・生成の作業中
- REVIEW_REQUIRED：生成済みだが最終確認が未完了、または確認後に編集されて確認が解除された状態（初回の生成成功時に DRAFT から遷移する）
- CONFIRMED：最終確認（4.6）を通過して保存された状態
- EXPORTED：出力済み。成立条件は U03・U08 で確定するまでは使用しない

編集・写真の追加削除・並べ替え・再生成のいずれかで内容が変わると、CONFIRMED は REVIEW_REQUIRED 側へ自動で戻る。

post_texts.confirmed は SNS×言語ごとの確認状態を表し、posts.status は投稿全体の状態を表す。一方の SNS の本文だけを編集した場合の詳細な扱いは U08 で確定するが、いずれの場合も編集した行の confirmed は解除され、投稿全体の status は CONFIRMED から REVIEW_REQUIRED へ戻る。

### 5.2 写真の認識（post_images.recognition_status）
- pending（未処理）→ processing（処理中）→ success（成功）／ failed（失敗）
- failed は recognize の再呼び出しで手動再試行する
- 写真の差し替え時は invalidated（無効）。生成の前提条件では success 以外はすべて未完了として扱う
- 写真の追加・削除・差し替えや認識結果の修正があると、投稿の recognition_confirmed は false に戻り、生成前に再確認が必要になる

### 5.3 英語の再翻訳（post_texts.needs_retranslation）
- 日本語の生成・再生成・手動編集で英語が古くなったら true
- translate の成功で false。true のままでは最終確認（confirm）を通らない

## 6. 制限と集計（サーバー側で強制）

| 制限 | 内容 | 根拠 |
| --- | --- | --- |
| 写真の形式・容量・枚数 | 投稿先ごとに検証（IG 8MB／FB 10MB／両方 8MB、最大10枚、jpg・jpeg・png） | FR-01 |
| 同意チェック | AI 処理（認識・生成・翻訳）の前に4項目すべて必須 | FR-01 |
| 全画像認識完了 | 1枚でも未完了があれば生成・再生成を拒否 | FR-02 |
| 再生成回数 | 初回生成と区別して集計し、残回数を返す。上限到達後は AI を呼ばない。仮置き：投稿×SNS あたり3回（U05） | FR-03 |
| 無料枠の利用量 | 呼び出し種別（認識／生成／翻訳）ごとに ai_usage で集計し、再起動後も維持する。上限到達時は処理を停止する（U12 で値確定） | 6章 非機能要件 |
| 二重実行の防止 | 同一対象の処理中は同じ処理を受け付けず、`409 PROCESSING_IN_PROGRESS` を返す（処理中ステータスで排他） | 6章 エラー時の扱い |

ai_usage には、実際の Gemini 呼び出しごとに1件記録する（無料枠の消費実績として数えるため、成否を問わない）。再生成回数の上限判定に、失敗した呼び出しを含めるかどうかは U05 で確定する。

利用枠の検証と ai_usage への記録は、同一トランザクションで原子的に行い、同時リクエストでも上限を超えないようにする（技術選定書5.2 の「原子的な利用枠予約」に対応）。

## 7. エラーコード一覧

| HTTP | code | 場面 |
| --- | --- | --- |
| 400 | BAD_REQUEST | リクエスト形式の不正 |
| 401 | UNAUTHORIZED | 未ログイン、セッション切れ |
| 401 | INVALID_CREDENTIALS | ログイン失敗 |
| 404 | NOT_FOUND | 対象が存在しない、または他ユーザーのデータ |
| 409 | PROCESSING_IN_PROGRESS | 同一対象の処理が実行中（二重実行の防止） |
| 422 | VALIDATION_ERROR | 必須項目の不足、確認パスワード不一致など |
| 422 | USERNAME_TAKEN | ユーザー名の重複 |
| 422 | CRAFT_NOT_SELECTED | 登録時の工芸未選択 |
| 422 | CONSENT_REQUIRED | AI 送信同意が不足 |
| 422 | PHOTO_LIMIT_EXCEEDED | 写真の容量・枚数・形式の超過 |
| 422 | INVALID_IMAGE | 画像として読み込めないファイル |
| 422 | RECOGNITION_INCOMPLETE | 未認識・失敗・無効の写真がある |
| 422 | TEXT_NOT_GENERATED | 英語生成の前に日本語本文がない |
| 422 | REGENERATION_LIMIT | 再生成回数の上限到達 |
| 422 | CONFIRM_REQUIREMENTS_MISSING | 最終確認の前提不足 |
| 429 | QUOTA_EXCEEDED | 無料枠の利用量上限に到達 |
| 502 | AI_GENERATION_FAILED | Gemini 側の処理失敗（認識・生成・翻訳） |
| 503 | AI_SERVICE_UNAVAILABLE | APIキー未設定・無効、AIサービス側の障害・タイムアウト |
| 500 | INTERNAL_ERROR | その他のサーバーエラー |

## 8. 未決定事項との対応

| ID | 設計書での扱い |
| --- | --- |
| U01 | 工芸は登録時の値を固定で参照する。変更 API は設けず、確定後に追加する |
| U02 | 工芸品情報は参照 API のみ。編集 API は確定後に追加する |
| U03 | コピー・DL・リンクの API は設けない。EXPORTED は予約だけして使わない |
| U04 | 画像補正・圧縮は行わず元画像を保存する。EXIF の扱いは確定後に従う |
| U05 | 再生成上限は仮置き3回（投稿×SNS 単位）。文字数・タグ数の正式値が決まるまでは件数のみ返し、超過判定はしない |
| U06 | 英語は翻訳処理として実装する。単言語出力の可否は確定後に調整する |
| U07 | 追加機能（SNS風プレビュー、テーマ／トーン、操作ガイド、履歴複製など）の API は設けない。採否が確定したら追加する |
| U08 | self_posted は status と独立のフラグとして扱う |
| U09 | 同意の再確認条件は未確定。現設計では投稿ごとに同意状態を保持し、AI 処理のたびに4項目すべてが true かを検証する。送信対象の変更時に同意を取り直すかどうかは、確定後に従う |
| U10 | API 契約に暗号化・キー保管の影響はない前提。確定後に保存方式だけ差し替える |
| U11 | ユーザー名・パスワード規則は仮置き（パスワード8文字以上）。セッション方式は推奨案を採用 |
| U12 | 無料枠の集計枠組みだけ先に作り、上限値は設定値として外出しする |
| U13 | 概要の最大文字数など入力値の上限は未確定のため、API では上限を設けず、確定後にバリデーションを追加する。DB の物理設計は2章の論理モデルを前提とする |
| U14 | 本書の API 契約そのものが確定対象。技術選定書6章の初期案からの変更点は3章に明記した |
| U15 | 推敲ルール（nihongo／humanizer）の適用は生成処理の内部（プロンプト）の扱いであり、API 契約には影響しない |
| U16 | API 契約には影響しない（公開方法・実機接続の確認事項） |
| U17 | API 契約には影響しない（チーム運用の事項） |

## 9. GitHub Pages 模擬版について
- 模擬版は実 API を呼ばず、実 API へのフォールバックも設けない（要件 11.1）
- 本設計書のエンドポイントは実動作版（ローカル起動）専用とする
