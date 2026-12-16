# 匠つむぎ — E-R図（ERD）設計書 v0.4

> 2026-12-16 Hydrogen画像認識反映版。画像認識は Gemini 4 Hydrogen (`gemini-4-hydrogen`)、日本語・英語の生成・再生成は Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)。画像認識のモデル選定は2026-12-16のチーム決定（ユーザー共有）。文章生成モデルは前版を維持。 gemini-prompt-design.md v0.12 と AI設計統合契約_v0.2.md をAI関連の現行契約として参照する。旧版の検証・履歴は当時の記録。非AIの残確認事項は今回確定しない。チーム承認・実API検証前。授業版はスマホのみ（A01回答）、Pagesは授業後（質問票1章）。旧Web/Cookie等の非AI契約は別途改訂対象。


> 2026-12-14 横断レビュー改訂案（原本：`E-R図_v0.1(5).md`）。既存の業務要件とレビュー済みUIを維持し、内部契約・具体値はチーム承認前。元文書の過去の検証記録・改訂履歴は当時の記録。現版の参照ファイル・修正理由・検証範囲は `基本設計整合性確認書_v0.1.md` と `レビュー対象・改訂版マニフェスト.md` を参照。

- 作成日：2026年12月9日
- 状態：基本設計ドラフト／チームレビュー前
- 基準：要件定義書ver3.1（現行ver3.2）・データフロー図_v0.4.md
- 対象：ローカル実動作版。GitHub Pages模擬版は実DB・認証・Gemini接続を行わないため、このERDの対象外。
- 目的：FR-01〜FR-09、P1〜P8、D1〜D6から論理エンティティ・属性・関連・整合性条件を定義し、次工程のテーブル設計へ引き継ぐ。

## 1. 設計方針と記法

- 本書は概念・論理データモデル。物理テーブル数、SQLite等のDB製品、SQL型、文字数、インデックス、暗号化実装は未確定。図の `id`、`code`、`state`、`structured`、`number`、`time`、`flag`、`text` は論理型を表し、SQL型ではない。
- PK＝主キー、FK＝外部キー、UK＝一意キー。複数PK記号は複合主キー。複合一意条件・NULL可否の詳細は本文を優先する。
- MermaidのCrow's Foot記法を使用。`||`＝必ず1、`o|`（左側は`|o`）＝0または1、`o{`＝0以上、`|{`＝1以上。実線は識別関係、破線は非識別関係。本図の多重度は安定状態を表し、処理中の一時状態は本文で補う。上限2・10等は図では表せないため制約で定義する。
- 確定要件、設計案、保留事項を区別する。U01〜U17は要件定義書12章のIDを維持する。
- 本案はD3とD5を同一投稿IDのWORKING/SAVED版として論理的に統合する。D3の更新は履歴の自動保存ではない。D5は手動保存した最新スナップショットのみを想定する（過去版履歴はU05/U08）。D6はこれと別の永続管理領域。
- 工芸情報は選択した工芸品IDから取得する。自動Web探索、RAG、SNS API連携、SNS投稿結果の取得、工房プロフィールの新設等を追加確定しない。
- 元資料は変更しない。下記の属性・多重度・テーブル候補は要件を実現するための設計提案。

## 2. 概念E-R図（全体像）

図は業務上の関連を要約している。認証セッション、版、同意、出典関連などの詳細は3章の論理図を参照。

```mermaid
erDiagram
    direction LR
    CRAFTS ||..o{ USERS : "登録時に選択"
    USERS ||..o{ POSTS : "所有"
    CRAFTS ||..o{ POSTS : "投稿時の対象"
    CRAFTS ||..o{ CRAFT_ITEMS : "日英情報"
    POSTS ||..|{ POST_VERSIONS : "作業版と保存版"
    POST_VERSIONS ||..o{ POST_IMAGES : "画像"
    POST_IMAGES ||--|| IMAGE_RECOGNITIONS : "認識結果"
    POST_VERSIONS ||..o{ POST_TARGETS : "投稿先"
    POST_TARGETS ||..o{ POST_CAPTIONS : "本文"
    POST_CAPTIONS ||..o{ CAPTION_TAGS : "タグ"
    POSTS ||..o{ REGEN_COUNTERS : "再生成回数"
    POSTS |o..o{ AI_OPERATIONS : "AI操作"
    AI_OPERATIONS ||..o{ AI_CALLS : "実呼出"
```
### 2.1 DFDと論理データ領域の対応

| DFD | 対応する論理エンティティ | 扱い |
|---|---|---|
| D1 | USERS, AUTH_SESSIONS | アカウントは永続、セッション方式は暫定 |
| D2 | CRAFTS, CRAFT_ITEMS, CRAFT_ITEM_TEXTS, CRAFT_SOURCES, CRAFT_TEXT_SOURCES, CRAFT_REP_IMAGES | 工芸情報・根拠・許諾の永続管理。暗号化要件あり |
| D3 | POSTS, POST_VERSIONS (WORKING), POST_TARGETS, POST_IMAGES, IMAGE_RECOGNITIONS, POST_CONSENTS, POST_CAPTIONS, CAPTION_TAGS | 作業領域。履歴に自動保存しない |
| D4 | IMAGE_ASSETS, POST_IMAGES | 元画像と版内の参照。認識用一時画像は保留 |
| D5 | POSTS, POST_VERSIONS (SAVED), POST_TARGETS, POST_IMAGES, IMAGE_RECOGNITIONS, POST_CONSENTS, POST_CAPTIONS, CAPTION_TAGS, POST_SELF_REPORTS | 手動保存済み投稿・本人申告 |
| D6 | REGEN_COUNTERS, AI_OPERATIONS, AI_CALLS, AI_QUOTA_BUCKETS, AI_CALL_QUOTAS | 回数・利用枠・呼出管理。永続化案、秘密・本文を保持しない |

## 3. 論理E-R図（領域別）

同じエンティティ名は同じ論理要素。図を分けても別テーブルを意味しない。以下の5領域図は全23候補の属性・関係をカバーする。

### 3.1 アカウント・工芸品情報（D1/D2）

```mermaid
erDiagram
    direction LR
    CRAFTS ||..o{ USERS : "選択される"
    USERS ||..o{ AUTH_SESSIONS : "認証状態を持つ"
    USERS {
        id user_id PK
        id craft_id FK
        text username UK
        text password_hash
        time created_at
        time updated_at
    }
    AUTH_SESSIONS {
        id session_id PK
        id user_id FK
        text token_digest UK
        time issued_at
        time expires_at
        time revoked_at
    }
    CRAFTS {
        id craft_id PK
        code craft_code UK
        state registration_state
    }
```
### 3.2 工芸品の多言語・出典・代表画像（D2）

```mermaid
erDiagram
    direction TB
    CRAFTS ||..o{ CRAFT_ITEMS : "情報項目を持つ"
    CRAFT_ITEMS ||..o{ CRAFT_ITEM_TEXTS : "言語別に記述する"
    CRAFTS ||..o{ CRAFT_SOURCES : "出典を持つ"
    CRAFT_ITEM_TEXTS ||--o{ CRAFT_TEXT_SOURCES : "根拠を関連付ける"
    CRAFT_SOURCES ||--o{ CRAFT_TEXT_SOURCES : "引用元となる"
    CRAFTS ||..o{ CRAFT_REP_IMAGES : "代表画像を持つ"
    CRAFT_SOURCES |o..o{ CRAFT_REP_IMAGES : "画像出典となる"
    CRAFTS {
        id craft_id PK
        code craft_code UK
        state registration_state
    }
    CRAFT_ITEMS {
        id craft_item_id PK
        id craft_id FK
        code item_kind
        number display_order
    }
    CRAFT_ITEM_TEXTS {
        id craft_text_id PK
        id craft_item_id FK
        code language
        text content
        state verification_state
        state translation_state
        time checked_at
        time updated_at
    }
    CRAFT_SOURCES {
        id source_id PK
        id craft_id FK
        text source_title
        text source_url
        time checked_at
    }
    CRAFT_TEXT_SOURCES {
        id craft_text_id PK, FK
        id source_id PK, FK
    }
    CRAFT_REP_IMAGES {
        id representative_image_id PK
        id craft_id FK
        id source_id FK
        text storage_ref
        text rights_holder
        text license_note
        state permission_state
        time checked_at
        number display_order
    }
```
### 3.3 投稿識別・作業版／保存版・画像・認識・同意（D3/D4/D5）

```mermaid
erDiagram
    direction TB
    CRAFTS ||..o{ USERS : "選択される"
    USERS ||..o{ POSTS : "所有する"
    CRAFTS ||..o{ POSTS : "投稿時の対象となる"
    POSTS ||..|{ POST_VERSIONS : "作業版と保存版を持つ"
    POSTS ||..o{ IMAGE_ASSETS : "元画像を所有する"
    POST_VERSIONS ||..o{ POST_IMAGES : "画像を順序付ける"
    IMAGE_ASSETS ||..o{ POST_IMAGES : "同一投稿内で参照される"
    POST_IMAGES ||--|| IMAGE_RECOGNITIONS : "認識状態を持つ"
    POST_VERSIONS ||--o| POST_CONSENTS : "送信確認を持つ"
    USERS {
        id user_id PK
        id craft_id FK
        text username UK
        text password_hash
        time created_at
        time updated_at
    }
    CRAFTS {
        id craft_id PK
        code craft_code UK
        state registration_state
    }
    POSTS {
        id post_id PK
        id user_id FK
        id craft_id FK
        time created_at
    }
    POST_VERSIONS {
        id version_id PK
        id post_id FK
        code version_role
        number edit_seq
        text description
        text ai_instruction
        flag english_requested
        state post_state
        number confirmed_edit_seq
        time confirmed_at
        time saved_at
        time updated_at
    }
    IMAGE_ASSETS {
        id asset_id PK
        id post_id FK
        text original_name
        text media_format
        number size_bytes
        text original_storage_ref
        time created_at
    }
    POST_IMAGES {
        id post_image_id PK
        id version_id FK
        id asset_id FK
        number display_order
    }
    IMAGE_RECOGNITIONS {
        id post_image_id PK, FK
        state recognition_state
        structured ai_features
        structured user_features
        flag user_confirmed
        time recognized_at
        time confirmed_at
    }
    POST_CONSENTS {
        id version_id PK, FK
        flag external_ai_understood
        flag free_tier_data_use_understood
        flag image_rights_confirmed
        flag no_sensitive_information
        text consent_scope_ref
        time confirmed_at
    }
```
### 3.4 投稿先・日本語／英語本文・タグ・本人申告（D3/D5）

```mermaid
erDiagram
    direction LR
    POSTS ||..|{ POST_VERSIONS : "作業版と保存版を持つ"
    POST_VERSIONS ||..o{ POST_TARGETS : "投稿先を選択する"
    POST_TARGETS ||..o{ POST_CAPTIONS : "言語別本文を持つ"
    POST_CAPTIONS ||..o{ CAPTION_TAGS : "タグを持つ"
    POSTS ||--o| POST_SELF_REPORTS : "本人申告を持つ"
    POSTS {
        id post_id PK
        id user_id FK
        id craft_id FK
        time created_at
    }
    POST_VERSIONS {
        id version_id PK
        id post_id FK
        code version_role
        number edit_seq
        text description
        text ai_instruction
        flag english_requested
        state post_state
        number confirmed_edit_seq
        time confirmed_at
        time saved_at
        time updated_at
    }
    POST_TARGETS {
        id target_id PK
        id version_id FK
        code platform
    }
    POST_CAPTIONS {
        id caption_id PK
        id target_id FK
        code language
        text body
        number content_revision
        number source_ja_revision
        structured craft_item_refs_json
        state translation_state
        time updated_at
    }
    CAPTION_TAGS {
        id tag_id PK
        id caption_id FK
        text tag_text
        number display_order
    }
    POST_SELF_REPORTS {
        id post_id PK, FK
        time reported_at
    }
```
### 3.5 AI再生成回数・実API呼出・利用枠（D6）

```mermaid
erDiagram
    direction TB
    POSTS ||..o{ REGEN_COUNTERS : "再生成枠を持つ"
    POSTS |o..o{ AI_OPERATIONS : "AI操作を識別する"
    REGEN_COUNTERS |o..o{ AI_OPERATIONS : "再生成操作を計数する"
    AI_OPERATIONS ||..o{ AI_CALLS : "実API呼出を管理する"
    AI_CALLS ||--o{ AI_CALL_QUOTAS : "利用枠への割当を持つ"
    AI_QUOTA_BUCKETS ||--o{ AI_CALL_QUOTAS : "利用枠を配分する"
    POSTS {
        id post_id PK
        id user_id FK
        id craft_id FK
        time created_at
    }
    REGEN_COUNTERS {
        id counter_id PK
        id post_id FK
        code scope_key
        number limit_value
        number used_count
        number reserved_count
        time updated_at
    }
    AI_OPERATIONS {
        id operation_id PK
        id post_id FK
        id counter_id FK
        code operation_kind
        code platform
        code language
        text request_key
        text input_revision_ref
        state operation_state
        state regen_count_state
        time created_at
        time finished_at
    }
    AI_CALLS {
        id call_id PK
        id operation_id FK
        code call_kind
        number call_order
        state call_state
        time reserved_at
        time dispatched_at
        time finished_at
        code safe_error_category
    }
    AI_QUOTA_BUCKETS {
        id quota_bucket_id PK
        code quota_scope
        code model_scope
        code metric
        text period_key
        number limit_units
        number reserved_units
        number consumed_units
    }
    AI_CALL_QUOTAS {
        id call_id PK, FK
        id quota_bucket_id PK, FK
        number reserved_units
        number accounted_units
        state accounting_state
    }
```
## 4. エンティティ一覧（論理候補）

| ID | エンティティ（英名） | 論理名 | ストア | 役割・保存方針 |
|---|---|---|---|---|
| ER-01 | `CRAFTS` | 工芸品 | D2 | 3種の識別子。MINO / KUTANI / TOKONAME。名称の表示はNAMEの言語情報を参照。 |
| ER-02 | `CRAFT_ITEMS` | 工芸品情報項目 | D2 | 工芸品の情報を種別ごとに保持。様式等は複数項目可。日英で同じ項目IDを共有する。 |
| ER-03 | `CRAFT_ITEM_TEXTS` | 工芸品情報の言語別本文 | D2 | JA/ENの内容と確認日。名称・読み仮名等も項目種別で表現。翻訳状態は設計案。 |
| ER-04 | `CRAFT_SOURCES` | 工芸品情報の出典 | D2 | 公式サイト・資料等の確認済み出典候補。URLだけで正確性を保証しない。 |
| ER-05 | `CRAFT_TEXT_SOURCES` | 工芸品本文と出典の関連 | D2 | 同一本文に複数出典、同一出典に複数本文を対応付ける。複合PK。 |
| ER-06 | `CRAFT_REP_IMAGES` | 工芸品の代表画像 | D2 | 担当者が登録し許諾を確認した画像。source_idは任意、許諾の根拠は必須。 |
| ER-07 | `USERS` | ユーザー | D1 | 新規登録で工芸品1種を必須選択。平文PW・確認PW・メールは保持しない。 |
| ER-08 | `AUTH_SESSIONS` | 認証セッション（暫定） | D1 | U11でサーバー側セッションを選んだ場合の論理候補。生のセッショントークンは保持しない案。 |
| ER-09 | `POSTS` | 投稿識別情報 | D3/D5 | 初回保存より前に識別子を発行する案。投稿時の工芸品と所有者を保持。単独では履歴表示対象にしない。 |
| ER-10 | `POST_VERSIONS` | 投稿の作業版・保存版 | D3/D5 | WORKINGとSAVEDを区別。各投稿に各役割最大1件。english_requestedは任意英語希望。description最大400字、ai_instruction最大200字（任意、版ごと）。 |
| ER-11 | `POST_TARGETS` | 投稿先 | D3/D5 | Instagram/Facebookの選択を版単位で管理。両方選択時は2件。 |
| ER-12 | `IMAGE_ASSETS` | 作品画像の保管情報 | D4 | 元画像の論理参照。物理保管はU04/U12。画像資産は同じ投稿内の版で共有する案。 |
| ER-13 | `POST_IMAGES` | 版と作品画像の関連 | D3/D4/D5 | 画像の登録・並び順・差し替えを版単位で管理。 |
| ER-14 | `IMAGE_RECOGNITIONS` | 画像認識結果 | D3/D5 | 1つの版内画像に1件の現在の認識状態。AI元値と本人修正値を区別。保存版にもコピーする。 |
| ER-15 | `POST_CONSENTS` | 外部AI送信確認 | D3/D5 | 4項目と対象範囲識別情報。再同意条件・文面版管理はU09。 |
| ER-16 | `POST_CAPTIONS` | SNS別・言語別投稿文 | D3/D5 | 1投稿先・1言語につき現在の本文1件。英語の対応日本語版番号とJAの根拠項目参照（順序付きJSON）を保持する案。 |
| ER-17 | `CAPTION_TAGS` | 投稿文のハッシュタグ | D3/D5 | 本文と同一トランザクションで更新。SNS・言語を重複保持しない。 |
| ER-18 | `POST_SELF_REPORTS` | 本人申告の投稿済み記録 | D5 | 投稿全体単位で最大1件の暫定案。記録ありを本人申告済みとして扱う。SNS別記録・編集時の扱いはU08。 |
| ER-19 | `REGEN_COUNTERS` | 再生成回数管理 | D6 | 投稿×SNS（scope_key IG/FB）の日英共通3回を使用する改訂案。残回数は算出。 |
| ER-20 | `AI_OPERATIONS` | AI論理操作記録 | D6 | 利用者の1回の論理操作を識別。API実呼出と分離。counter_idは再生成の場合のみ。画像・本文・鍵は持たない。 |
| ER-21 | `AI_CALLS` | Gemini API呼出管理 | D6 | 1回の実API呼出候補につき1件。予約して未送信の記録も扱う。応答本文・秘密情報は保存しない。 |
| ER-22 | `AI_QUOTA_BUCKETS` | API利用枠 | D6 | アプリ側で設定した利用枠。Google側の課金プロジェクト等の実際の適用範囲に合わせる。キーそのものは保持しない。 |
| ER-23 | `AI_CALL_QUOTAS` | API呼出と利用枠の関連 | D6 | 1呼出が複数の制限（時間窓・回数・トークン等）に関係する場合の関連。複合PK。 |

23候補は固定テーブル数ではない。特に認証セッション、同意と認識の1対1分離、工芸情報の項目別構造、AI利用枠の関連、タグの行管理は設計案。3人開発で過剰に分割しないよう、次工程で要件を満たす範囲で統合を検討する。

## 5. 関連・多重度・一意性

### 5.1 主な関連と上限

| 親 | 子 | 子の数（親1件あたり） | 制約・補足 |
|---|---|---|---|
| CRAFTS | USERS | 0..N | 新規ユーザーのcraft_idは必須1つ（旧データはU01） |
| USERS | AUTH_SESSIONS | 0..N | セッション方式暫定。失効・期限を管理 |
| CRAFTS | CRAFT_ITEMS | 0..N | 初期登録途中は0可。利用可能な工芸情報は歴史・特徴等を検証 |
| CRAFT_ITEMS | CRAFT_ITEM_TEXTS | 0..2 | JA/ENのみ、同じ言語は1件。必須情報は利用可能状態で揃える |
| CRAFTS | CRAFT_SOURCES | 0..N | 出典を登録。登録必須性の詳細はU02 |
| CRAFT_ITEM_TEXTS / CRAFT_SOURCES | CRAFT_TEXT_SOURCES | 各0..N | 多対多の中間。確認済み生成情報には根拠を関連付ける案 |
| CRAFTS | CRAFT_REP_IMAGES | 0..N | 件数・必須性はU02。出典は0..1、許諾確認は必須 |
| USERS / CRAFTS | POSTS | 各0..N | 投稿は所有者1名・対象工芸1種。工芸変更時の過去投稿はU01 |
| POSTS | POST_VERSIONS | 1..2 | WORKING最大1、SAVED最大1。初回保存前はWORKINGのみ。生成・削除のトランザクション中を除く |
| POST_VERSIONS | POST_TARGETS | 0..2 | 入力途中は0可、生成・確認済み保存は1以上。IG/FB以外不可 |
| POSTS | IMAGE_ASSETS | 0..N | 編集中・保存版の画像を共有できる。同一投稿内に限定 |
| POST_VERSIONS | POST_IMAGES | 0..10 | 生成・確認済み保存は1..10、入力途中は0可 |
| IMAGE_ASSETS | POST_IMAGES | 0..N | 参照中は削除不可。各版では同一画像を1件に限定する案 |
| POST_IMAGES | IMAGE_RECOGNITIONS | 1 | 画像登録時に未処理状態を作る案。認識前は特徴値なし |
| POST_VERSIONS | POST_CONSENTS | 0..1 | AI送信前に4項目成立が必須。変更時再確認条件はU09 |
| POST_TARGETS | POST_CAPTIONS | 0..2 | JA/ENのみ。同一言語1件。英語の実行条件はU06 |
| POST_CAPTIONS | CAPTION_TAGS | 0..N | SNS別上限はU05。順序を保持 |
| POSTS | POST_SELF_REPORTS | 0..1 | 本人申告、SAVEDがある場合に操作可能とする暫定案（U08） |
| POSTS | REGEN_COUNTERS | 0..N | 投稿×SNSのJA/EN共通3回枠 |
| POSTS | AI_OPERATIONS | 0..N | 通常時は投稿1件に属する。削除時に匿名集計化する場合のみ親なし可（U10/U12/U13） |
| REGEN_COUNTERS | AI_OPERATIONS | 0..N | 初回・画像認識等はcounter_idなし。再生成時は対応する枠1件（U05/U06） |
| AI_OPERATIONS | AI_CALLS | 0..N | 実API呼出前に拒否なら0、1操作が複数呼出を含む場合を想定 |
| AI_CALLS / AI_QUOTA_BUCKETS | AI_CALL_QUOTAS | 各0..N | 実送信前に必要な利用枠との関連を成立させる。複数制限対応案 |

### 5.2 複合一意条件（次のテーブル設計へ）

| 対象 | 一意条件・キー候補 |
|---|---|
| USERS | username（大文字小文字・正規化ルールはU11） |
| CRAFTS | craft_code（3種） |
| CRAFT_ITEMS | craft_id + item_kind + display_order。単一項目は種別内1件 |
| CRAFT_ITEM_TEXTS | craft_item_id + language |
| CRAFT_TEXT_SOURCES | craft_text_id + source_id（複合PK） |
| POST_VERSIONS | post_id + version_role |
| POST_TARGETS | version_id + platform |
| POST_IMAGES | version_id + display_order、version_id + asset_id（重複画像を禁止する案） |
| IMAGE_RECOGNITIONS | post_image_id（PK兼FK） |
| POST_CONSENTS | version_id（PK兼FK） |
| POST_CAPTIONS | target_id + language |
| CAPTION_TAGS | caption_id + display_order（同じタグ文字列の重複可否はU05） |
| POST_SELF_REPORTS | post_id（PK兼FK） |
| REGEN_COUNTERS | post_id + scope_key（空のスコープは禁止） |
| AI_OPERATIONS | post_id + request_key（存続中の投稿で重複実行を拒否。匿名化後は再実行不可） |
| AI_CALLS | operation_id + call_order |
| AI_QUOTA_BUCKETS | quota_scope + model_scope + metric + period_key |
| AI_CALL_QUOTAS | call_id + quota_bucket_id（複合PK） |

同一投稿・工芸品に属することの横断検証：POST_IMAGESの版と画像資産は同じpost_id、CRAFT_TEXT_SOURCESの本文と出典は同じcraft_id、代表画像の出典も同じcraft_id、再生成操作とカウンターは同じpost_idであること。単独FKだけでは保証できないため、複合FKまたはトランザクション内検証等を次工程で確定する。非公開操作で認証・所有権・認可を確認する。公開工芸情報等の例外はAPI設計書3章に従う。

## 6. 工芸品の日英20項目との対応

要件10.1を維持する。次の項目種別は設計用コードであり、項目数を削減するものではない。言語非依存の画像・出典URL・日付は二重登録しない。日英の表示時に共通データを参照する。出典の言語別表示名、読み仮名の英語版表示はU02で確定する。

| No. | 要件項目 | 論理保存先・項目種別 | 条件 |
|---|---|---|---|
| 1 | 工芸品の名称 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：NAME | 選択は必須、名称情報の登録詳細はU02 |
| 2 | 工芸品の読み仮名 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：READING | U02 |
| 3 | 都道府県・産地 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：REGION | U02 |
| 4 | 工芸品の概要 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：SUMMARY | U02 |
| 5 | 代表的な画像 | CRAFT_REP_IMAGES | 許諾必須、画像の登録必須性はU02 |
| 6 | 歴史 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：HISTORY | 必須 |
| 7 | 特徴 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：FEATURES | 必須 |
| 8 | 種類・様式 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：STYLE | U02。様式ごとの項目・日英表示に対応 |
| 9 | 原材料 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：MATERIAL | 書ける範囲 |
| 10 | 伝統技法・製造方法 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：TECHNIQUE | U02 |
| 11 | 釉薬・絵付け・装飾 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：DECORATION | U02 |
| 12 | 代表的な商品 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：PRODUCT | U02 |
| 13 | 使い方・楽しみ方 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：USAGE | U02 |
| 14 | 取り扱い・手入れ方法 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：CARE | U02 |
| 15 | 文化的背景 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：CULTURE | U02 |
| 16 | 認定・指定情報 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：DESIGNATION | U02 |
| 17 | 専門用語・用語解説 | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：GLOSSARY | U02 |
| 18 | 発信キーワード | CRAFT_ITEMS → CRAFT_ITEM_TEXTS：KEYWORD | U02 |
| 19 | 公式サイト・出典 | CRAFT_SOURCES / CRAFT_TEXT_SOURCES | 記録、必須性詳細U02 |
| 20 | 情報確認日 | CRAFT_ITEM_TEXTS.checked_at / CRAFT_SOURCES.checked_at / CRAFT_REP_IMAGES.checked_at | 記録、画面での代表確認日の算出はU02 |

### 6.1 更新と生成参照

- 利用可能な初期工芸品は3種のみ。日英20項目を表示・参照し、歴史・特徴を必須とする。未登録・未確認の項目をAIで勝手に埋めない。
- 工芸品の一般情報は画像認識結果や個別作品の事実と区別する。本文生成時は出典確認済みの工芸情報、本人の概要、確認済み認識結果を使用する。
- ユーザー固有の情報修正・追加保存はU02の決定待ち。現案で一般ユーザーが共通マスターを直接編集できるとは扱わない。採用時は別のユーザー別修正エンティティ（日英の修正値・対象項目・根拠・確認日・所有者）を検討し、P2のDFDも更新する。
- 日本語工芸情報を変更した場合、対応英語を要確認とする案。過去に保存された投稿本文をマスター更新によって書き換えない。生成参照元の版・項目IDを長期保持する必要性はU02/U13。初期版で参照履歴テーブルを必須化しない。
- 工芸品情報の暗号化は要件。本文・出典・画像・ログの具体的範囲と暗号化方式、鍵管理はU10。暗号化対象に対する検索・参照・一意性の実現方法は物理設計で検討する。

## 7. 投稿・画像・本文のデータライフサイクル

### 7.1 編集中と手動保存の分離（D3/D5）

| 操作 | 論理データの扱い |
|---|---|
| 新規投稿開始 | POSTSに不変のpost_idを割り当て、WORKING版を作る。履歴に表示しない |
| 写真登録・認識・本文生成・編集 | WORKINGの関連データのみ更新。D6は別に記録 |
| 手動下書き保存 | WORKINGのスナップショットをSAVEDに反映。未完了の入力も許可 |
| 確認済み保存 | 受け入れ条件を再検証し、SAVEDへ一体で反映 |
| 履歴再編集 | keep_workingは既存WORKING継続、restore_savedはSAVEDを新WORKINGに復元。同じpost_id、回数はD6を参照 |
| 編集後に離脱 | SAVEDを無断更新しない。WORKINGの保持・破棄条件はU08 |
| 再保存 | 旧SAVEDと新SAVEDの入替を原子的に行う。画像資産は参照が残る限り保持 |
| 履歴削除 | 対象post_idの版・関連データ・未参照画像を削除。D6の個人紐付けの扱いはU10/U12/U13 |

- WORKING領域をサーバー側に保持することは、利用者向けの下書き自動保存とは異なる。保存寿命・再起動後の復元可否はU08/U13。再生成枠の管理は再起動で消えないようにする。
- 保存時に版内の関連（投稿先・画像順・認識・同意・本文・タグ）を一緒にコピーする。コピー先のID・FKを対応付け、画像本体は同一post_id内で共有可能とする。元画像の差替は新しいasset_idを作り、保存版の内容を変えない。
- 保存版を読み出して再編集する際、既存WORKINGに未保存変更がある場合は無断で上書きしない（U08）。重複した履歴投稿を生成しない。
- `edit_seq` は関連する入力・画像・本文・タグ等が変わるたびに更新する設計案。確認済みの版番号 `confirmed_edit_seq` と比較し、変更後は確認を解除する。編集中の確認済み表示・発信支援は新しい内容の確認まで無効。過去のSAVEDは最後の保存時点と明示する。片側SNS編集・自己申告記録の具体的扱いはU08。
- 保存に失敗した場合、直前のSAVEDと編集内容を保持し、成功表示を行わない。DBとファイルをまたぐ原子性・復旧は詳細設計で決める。

### 7.2 画像・認識・外部AI送信同意

| 項目 | 必要な制約 |
|---|---|
| 画像登録 | JPG/JPEG/PNG、1枚8MB（IG/両方）・10MB（FBのみ）、最大10枚。MBの定義・最大画素数はU12 |
| 認識結果 | 器の種類・色彩・形状・模様・視覚的質感を基本。AI抽出値と手動修正値を独立管理する。構造化形式・項目別NULLの扱いはU12 |
| 本人修正値 | 未修正と明示的な値の削除を区別できる構造とする。修正結果を使用し、AI元値は上書きしない |
| 認識状態 | UNPROCESSED / PROCESSING / SUCCESS / FAILED / INVALID（英名案） |
| 画像変更 | 差替・変更画像の認識を無効化し、確認を解除する。旧保存版の認識結果は保持 |
| 同意 | 外部送信、無料枠データ利用、使用権限、個人・機密情報なしの4項目すべて。対象範囲の一致を検証。再確認条件U09 |
| 生成条件 | 登録画像1枚以上、選択SNS有効、全画像SUCCESS・本人確認済み、同意成立。サーバーでも拒否条件を検証 |
| 再試行 | 失敗画像のみ手動再試行。自動再試行なし。現在の画像・版と結果が対応しない場合は採用しない |
| 削除 | 作業版・保存版いずれにも参照されない元画像だけ削除。期限、補正画像・EXIFはU04/U12 |

撮影やAI認識だけで産地・素材・技法・安全性等を確定しない。工芸IDとユーザー入力を根拠とする。画像認識に必要なデータはD4/D3から取得し、Geminiへは秘密情報や不要データを送らない。

### 7.3 本文とタグ・翻訳状態

| platform | language | 例（1つの版で両SNSを選択した場合） |
|---|---|---|
| IG | JA | IG向け日本語本文＋タグ |
| IG | EN | IG向け英語本文＋タグ（生成した場合） |
| FB | JA | FB向け日本語本文＋タグ |
| FB | EN | FB向け英語本文＋タグ（生成した場合） |

- 投稿先はPOST_TARGETS、本文はPOST_CAPTIONS、タグはCAPTION_TAGSに分け、本文のSNS・言語の重複を防ぐ。
- 日本語を先に生成する。英語は別処理。ENは任意・本人確認済みJAを自然な英語に別呼出で生成。併記出力・正式表記等の詳細はU06。日英併記は表示の組立てとして扱い、第三の言語データを増やさない案。
- 成功した再生成では該当SNS・言語の本文と全タグを一体で更新。失敗・中止・古い要求の結果は最後に成功した内容を変えない。
- 日本語本文・タグの変更で `content_revision` を進め、対応英語を要再翻訳・再確認とする案。英語には参照した日本語の `source_ja_revision` を保持し、現在版との差を検証する。手動英語編集だけで不整合を解消済みとしない。再翻訳または本人確認の成立条件はU06。状態候補：NOT_APPLICABLE（JA）、CURRENT、NEEDS_REVIEW（EN）。英語未生成は行なし。
- 文字数・タグ数・残回数は算出値であり、原則重複保存しない。上限値・文字数算定・絵文字条件はU05。
- 最終確認時は必要な日本語／英語本文、タグ数・文字数、全画像認識・本人確認、同意、確認対象版を再検証する。

### 7.4 投稿状態と本人申告

| 状態 | 扱い |
|---|---|
| DRAFT | 入力途中・下書き |
| REVIEW_REQUIRED | 生成済み、未確認・再確認が必要 |
| CONFIRMED | 現在の内容が要件の最終確認条件を満たす |
| EXPORTED | U03/U08が決定するまで実装・データ登録しない |
| 本人申告の投稿済み | POST_SELF_REPORTSの存在で別管理する暫定案。実SNSの成功を証明しない |

本人申告はSNS APIから自動取得しない。SNS別・言語別の記録や編集時の保持・取り消し条件はU08。コピー・画像DL・リンク・出力の確定前は専用出力履歴エンティティを設けない。

## 8. AI利用制限と再生成のデータ設計（D6）

### 8.1 2種類の回数を分ける

| 概念 | エンティティ | 管理単位 |
|---|---|---|
| 再生成回数 | REGEN_COUNTERS / AI_OPERATIONS | ユーザーの論理的な再生成操作（投稿/SNS/言語など、U05/U06） |
| Gemini API利用量 | AI_CALLS / AI_QUOTA_BUCKETS / AI_CALL_QUOTAS | 実呼出、適用される利用枠・時間窓・計測単位（U12） |

画像認識1枚ずつの呼出、日本語生成、英語生成は実呼出として管理。1回の論理的な操作が複数の実呼出を含む可能性を考慮する。APIキーの値を利用枠の識別子として保存しない。利用枠は契約・プロジェクト・モデル等の実際の適用範囲に合わせて、秘密ではない設定上の識別子を使う。Geminiの正式な無料枠・値は本書では確定しない。

### 8.2 同時実行・失敗時の整合性（設計案）

1. サーバー側で所有権、対象版・同意、対象画像の認識可能状態（認識操作）または全画像SUCCESS・本人確認（JA/EN生成操作）、必要な上書き確認を検証し、request_keyで重複を防ぐ。認識操作そのものに全認識成功を要求しない。再生成枠は必要な場合だけ確保する。
2. 実呼出ごとに必要なすべての利用枠を原子的に確保してから送信する。上限到達・確保失敗時は送信しない。SDKの自動再試行も行わない。
3. AI_OPERATIONSの状態は例として RESERVED / RUNNING / SUCCEEDED / FAILED / CANCELLED / UNKNOWN。AI_CALLSは RESERVED / SENT / SUCCEEDED / FAILED / CANCELLED / UNKNOWN 等を候補とする。予約と送信済みを区別する。
4. 実呼出の結果を記録し、確保枠を確定消費・解放する。消費有無が不明なタイムアウト等は無条件で解放せず保守的に扱う。復旧・期限・計数ルールはU12。利用枠集計と個別呼出の割当は整合させる。
5. 再生成操作の計数は、適用単位ごとに一度だけ確定する。失敗時計数はU05。予約状態は未確定分を含むので残回数表示と整合させる。残回数候補 = max(0, limit_value - used_count - reserved_count)。
6. 応答の採用前にWORKING版と入力の版識別情報を再照合する。別の画像・編集後の本文に古いAI結果を適用しない。AI操作中の編集禁止／楽観ロック等の実装方式はU14で確定する。
7. 本文・タグの更新は同一トランザクションで実施する。再生成枠の決着と応答の採用可否は再実行・障害復旧で二重計数しない設計にする。失敗時は旧本文を保持。

D6には画像・本文・ユーザー名・平文PW・APIキー・トークン・エラー原文を入れない。`input_revision_ref` は版と編集番号を照合する不透明な識別子の設計案で、長期保持する業務本文や画像のハッシュを意味しない。通常処理中のみ必要な情報を保持し、匿名化時は関連識別子も除去する。

### 8.3 再生成枠の選択肢（U05/U06）

| 計数案 | scope_keyの例（仮） | 課題 |
|---|---|---|
| 投稿全体 | POST | 最も簡単。両SNSや英語を同じ枠で数える場合の公平性 |
| SNS別 | IG / FB | SNSごとに独立した上限 |
| SNS・言語別 | IG:JA / IG:EN / FB:JA / FB:EN | 詳細制御できるが枠総数が増える |

1操作が複数枠を消費する仕様を採用する場合、現在のAI_OPERATIONS.counter_id（最大1枠）を操作・カウンターの関連エンティティへ変更する必要がある。現案では1操作＝最大1再生成枠。上の表は比較履歴。採用案はSNS別JA/EN共通3回。失敗時計数・復旧等はU05/U12承認待ち。新規投稿作成による無料枠回避はグローバルなD6利用枠で防ぐ。

D1の認証列は認証層だけが取得する。内部主体IDによる所有権照合は許容するが、AI入力に内部IDや認証情報を含めない。D6のUNKNOWNは外部消費不明と論理結果採用不可を区別し、旧結果を復活させず安全に決着する。詳細はAPI v0.4およびSEC-04/05/14。

## 9. 削除・セキュリティ・データ整合性

| 削除対象 | 関連データの処理（設計案） |
|---|---|
| ユーザー | 認証失効、作業・保存投稿、認識、同意、本文タグ、本人申告、画像を対象に削除。失敗・途中状態を成功扱いしない |
| 投稿 | 版・版の投稿先と本文タグ・画像関連と認識・同意・本人申告・再生成カウンターを削除。進行中AI操作は失効させ、遅延結果の復元を拒否 |
| 版 | 子の投稿先・本文タグ・画像関連・認識・同意を削除。共有画像資産の参照確認後に不要ファイルだけ削除 |
| 工芸品 | ユーザー／投稿の参照がある場合は削除不可とする案。3種の初期マスターは通常削除しない |
| 工芸情報出典 | 関連本文の確認状態を再検証。無根拠の生成参照を防ぐ |
| D6 | アカウント削除時の個人紐付け消去と無料枠保持を両立。U10/U12/U13で保持期間・匿名化・削除を確定する |

- D6の削除案：呼出結果・必要な消費集計を確定し、再生成用個人紐付けを削除。個別ログが不要なら集計だけ残して個別行を消す。個別保持が必要な場合はpost_id・counter_id・request_key・input_revision_ref等を除去し、再識別可能性（時刻等も含む）を評価する。`AI_OPERATIONS.post_id`、`counter_id`、匿名化時の要求識別情報は任意にできる設計候補。匿名化した操作から投稿や本文を復元できないこと。単にFKをNULLにするだけでは匿名化を保証しない。
- 認証・認可：全書込・読込・削除・画像取得・AI処理の本人確認。クライアントのuser_idを信用しない。セッション方式はU11。パスワードのハッシュ化は必須、Argon2idは技術候補。
- 工芸情報の暗号化は要件であり、暗号化対象と検索方法、鍵の保管・ローテーション・バックアップはU10で決定。キーはDB業務データに含めない。暗号化対象のログへの出力を避け、個人情報・秘密情報・本文等のログ保存を制限する。
- 画像ファイル削除とDB削除が別処理になる場合は、不整合の検出・再実行可能な後処理を設計する。所有権・参照確認をせずファイルを削除しない。

## 10. 要件・DFDとのトレーサビリティ

| 要件 | DFDプロセス・主なDF番号 | 対応する論理データ | 主な確認点 |
|---|---|---|---|
| FR-01 | P3 / DF-025〜033 | POSTS, POST_VERSIONS, POST_TARGETS, IMAGE_ASSETS, POST_IMAGES, POST_CONSENTS | 画像上限、投稿先、順序、同意、入力保持 |
| FR-02 | P4 / DF-034〜047 | POST_IMAGES, IMAGE_RECOGNITIONS, AI_OPERATIONS, AI_CALLS | 全画像認識成功、AI値と本人修正、再試行 |
| FR-03 | P5/P8 / DF-048〜059, 093〜098 | CRAFT_ITEM_TEXTS, POST_CAPTIONS, CAPTION_TAGS, REGEN_COUNTERS, AI関連 | 3情報参照、回数制限、本文タグ同時更新、失敗保持 |
| FR-04 | P5/P6 / DF-055〜059, 060〜065 | POST_CAPTIONS, CAPTION_TAGS, AI関連 | 日本語先行、英語別処理、再翻訳・タグ更新 |
| FR-05 | P6 / DF-060〜074 | POST_VERSIONS, POST_CAPTIONS, CAPTION_TAGS, POST_CONSENTS, IMAGE_RECOGNITIONS | 編集後確認解除、最終確認、確認済み保存 |
| FR-06 | P6/P7 / DF-070〜092 | POSTS, POST_VERSIONS, POST_SELF_REPORTS, 関連データ | 手動保存、本人履歴・検索・再編集・削除 |
| FR-07 | P7 / DF-080〜084 | SAVED版、POST_TARGETS, POST_CAPTIONS, POST_IMAGES | 確認済み表示、外部実投稿なし。出力方式保留 |
| FR-08 | P1/P7 / DF-001〜014, 085〜092 | USERS, AUTH_SESSIONS, CRAFTS, 投稿関連 | 工芸必須選択、ユーザー名重複拒否、PWハッシュ、削除 |
| FR-09 | P2/P5 / DF-015〜024, 053 | CRAFTS, CRAFT_ITEMS, CRAFT_ITEM_TEXTS, CRAFT_SOURCES, CRAFT_TEXT_SOURCES, CRAFT_REP_IMAGES | 日英20項目、歴史特徴、出典・画像許諾・暗号化 |
| 6章・11章 | P1〜P8、模擬版 | 全領域、特にD6 | 認可、無料枠・再起動、秘密保護、実動作版と公開版分離 |

DFDからの設計追加：安定投稿ID、作業版と保存版の区別を実現する版エンティティ、原子的な利用枠予約、論理操作と実呼出の分離、版番号照合を提案した。これらは要件を満たすための設計候補であり、既存DFDのD1〜D6を物理テーブルへ一対一変換したものではない。

## 11. 未決定事項とテーブル設計への引継ぎ

| ID | 未決定事項 | ERDへの影響・次工程での決定 |
|---|---|---|
| U01 | 工芸品変更・旧データ | USERS.craft_idとPOSTS.craft_idの変更・保持方針 |
| U02 | 工芸情報・編集権限 | 日英項目の必須性・登録担当・翻訳更新・出典・代表画像・ユーザー修正情報の追加有無 |
| U03 | 発信サポート | EXPORTED・出力記録の追加有無。現案は表示のみ |
| U04 | 画像認識補正 | IMAGE_ASSETS・認識用一時画像の保存要否 |
| U05 | 再生成・SNS制限 | REGEN_COUNTERSのscope、上限、失敗計数、旧本文保持、タグ制限、複数枠関連の採否 ／ AI統合：再生成上限・計数単位は投稿×SNSのJA/EN共通3回（AI設計記録）。初回・失敗・取消・UNKNOWN・最終SNS上限・絵文字・Undo詳細は承認待ち。 |
| U06 | 英語出力 | 英語の必須性・日本語版参照・英語再生成枠・日英整合性 ／ AI統合：JA先行・本人確認済みJAから任意EN別生成。直接入力・表示/併記保存・正式英語表記・再確認方法は承認待ち。 |
| U07 | 追加機能・画面 | テーマ、トーン、独立プレビュー、複製、追加入力等の採否による属性追加 |
| U08 | 状態・保存 | WORKING保持期限・保存版の範囲、自己申告粒度・編集時の扱い、EXPORTED、履歴上限 |
| U09 | 同意・権利 | 同意対象・文面版・再同意条件、画像の利用許諾 |
| U10 | 秘密情報・暗号化 | 暗号化対象・型・鍵管理・ログ・D6の個人紐付け消去 |
| U11 | 認証 | セッション採否・ユーザー名制約・PW要件・削除時再認証 |
| U12 | 画像・AI | 保存参照・最大画素・認識JSON・モデル・利用枠・未知応答時の扱い ／ AI統合：画像認識 gemini-4-hydrogen（チーム決定）、日英生成 gemini-3.5-flash-lite（維持）、比較 gemini-3.8-flash（PoC候補）。各プロジェクトの実枠・SDK版・品質・時間・画像安全上限・UNKNOWNはPoC/承認待ち。 |
| U13 | DB・保存 | DB製品・ORM・PK形式・テーブル分割、削除・移行、概要長、保存単位 |
| U14 | 技術スタック・API | API契約、エラー形式、排他・トランザクション実装、版照合 |
| U15 | 推敲スキル | プロンプト運用。現案では独立DBエンティティを追加しない ／ AI統合：nihongo/humanizer liteを言語別固定指示に毎回含める。権利・配布元・品質検証は承認待ち。 |
| U16 | UI・公開 | 完成モックとの照合。公開模擬版と実DB分離 |
| U17 | チーム運営 | レビュー責任者・期限・完成条件。業務DBには追加しない |

### 11.1 3人チームでのレビュー優先順位

- [ ] 投稿IDとWORKING/SAVEDの分離（保存しない操作、再開、削除）を承認する。
- [ ] 工芸品20項目の管理単位・必須性・日英・出典・ユーザー修正権限を決める。
- [ ] 再生成の上限・単位・失敗時・英語の扱いを決める。
- [ ] 画像認識の項目・構造、同意更新、元画像・一時画像の保管と削除を決める。
- [ ] 本人申告の投稿済み・EXPORTED・最終確認・履歴保存の条件を決める。
- [ ] DB・認証方式・暗号化・API利用枠の永続管理・アカウント削除の方針を決める。
- [ ] 各エンティティの最小構成を確認し、不要な分割・重複を減らす。
- [ ] MermaidをGitHub等で実描画し、要件・DFD・ERD間の差分をレビューする。

### 11.2 次工程（テーブル設計書）で確定するもの

DB製品とバージョン、テーブル名・カラム名、物理型、PK/FK、NOT NULL、UNIQUE/CHECK、初期値、インデックス、複合FK、参照削除、暗号化対象、トランザクション境界、初期データ、マイグレーション、制約の実装・テストを整理する。本書はDDLや物理テーブル定義書ではない。

## 12. 設計検証用の確認シナリオ

| ID | ケース | 期待する論理データの状態 |
|---|---|---|
| ER-T01 | 工芸品未選択の新規登録 | USERSを作成しない |
| ER-T02 | 同じ工芸品を複数人が選択 | CRAFTSは共通、USERSは分離 |
| ER-T03 | 写真3枚登録、1枚失敗 | 版画像3件、認識3件、生成不可。成功した2枚を保持 |
| ER-T04 | 認識結果を本人が修正 | AI元値を残し修正値を保持。本人確認済みの値を生成参照 |
| ER-T05 | 保存後にWORKINGの画像を差替 | SAVEDの画像参照・認識結果を維持し、WORKINGだけ無効化 |
| ER-T06 | 両SNSに日本語生成 | 2投稿先・各JA本文1件。タグは本文ごとに関連 |
| ER-T07 | 英語生成後、日本語を編集 | 対応英語を要確認、現在版の最終確認解除 |
| ER-T08 | 再生成成功 | 対象本文・タグを同時更新。他SNS/言語の本文は保持（必要な翻訳状態は更新） |
| ER-T09 | 再生成失敗・タイムアウト | 旧本文・タグ保持。API利用枠と再生成計数は決定したルールで処理 |
| ER-T10 | 連続クリック・同時送信・再読み込み | 二重実行・枠超過なし。回数がリセットされない |
| ER-T11 | 手動保存後に履歴から再編集 | 同一post_id・回数維持。保存操作前は旧SAVED維持 |
| ER-T12 | 他人の履歴ID・画像IDを指定 | 所有権検証で拒否、他人データを変更・参照しない |
| ER-T13 | 確認済みの投稿文を編集 | WORKINGの確認解除、再確認なしに現内容を確定しない |
| ER-T14 | 本人申告の投稿済み登録 | 自己申告記録のみ。SNS API呼出なし |
| ER-T15 | アカウント削除 | その人の投稿・関連情報・画像・認証を削除。共通工芸品は維持、D6は承認した保持方針に従う |
| ER-T16 | 工芸情報を変更 | 過去の保存済み投稿本文・タグを自動更新しない |
| ER-T17 | 工芸品情報に根拠なし | 正式生成の参照元にしない。日英・出典・確認日・画像許諾を検証 |
| ER-T18 | GitHub Pages模擬版を起動 | 実DB・実AI・実認証への接続なし |

シナリオは設計レビュー用。実施済みテストではない。

## 13. 参照資料・確認範囲

- 要件定義書ver3.3.md：5章（80〜183行）、6章（185〜198行）、8章（214〜230行）、10章（271〜320行）、11章（322〜360行）、12章（362〜393行）、13章（395〜412行）。
- データフロー図_v0.4.md：2.2（31〜42行）、5章（182〜458行）、7章（472〜575行）、8章（577〜590行）、9章（592〜612行）。
- Mermaid公式ER図記法（2026年12月9日確認）：https://mermaid.js.org/syntax/entityRelationshipDiagram.html
- 元資料の要件とDFDのデータ領域を参照して論理案を作成した。実DB・DDL・コード・Gemini実通信・完成モックver2.0の確認は対象外。Mermaidの構造チェックは行うが、GitHubでの実描画は未確認。最新のGemini利用枠・SNS上限値は再調査せず未確定を維持する。

## 横断レビュー改訂記録（2026-12-14）

- 原本は変更していない。本改訂版の変更・残課題・実行した静的検証は `基本設計整合性確認書_v0.1.md` を参照。
- U01〜U17の正式承認、実装・実API・ブラウザ実機・セキュリティ試験は未実施。従来のテスト結果と今回の再検証を区別する。

## 2026-12-16 AI設計統合 — 現版の適用事項

ER-10に任意ai_instruction追加。ER-19はIG/FB共通枠を利用し、ER-20〜23は既存のまま。英語確認はAPI20の版照合で扱い列を増やさない。プロンプト資産はGit管理、D6に全文保存しない。

詳細・承認状態・受入条件は `AI設計統合契約_v0.2.md`。この追補と上記改訂箇所は旧版の同一AI項目に関する候補記述より優先する。非AI項目・旧履歴は変更しない。


**追加の根拠参照契約（2026-12-16）**：JA生成成功時、ER-16 `craft_item_refs_json` に選択した工芸項目ID・JA内容ダイジェストの順序付き配列を本文・タグと原子的に保存する案。ENはその同じ項目の承認済み英語版のみ参照し、JA根拠が変化・欠損・未確認なら停止。ID・ダイジェストはAIへ送らない。手動JA編集では参照を保持し、版コピー・復元は参照も複製する。採用時のUndoは参照も復元する。詳細はAI設計統合契約_v0.2.md。

## 2026-12-16 Hydrogen画像認識の反映（現版優先）

画像認識は Gemini 4 Hydrogen (`gemini-4-hydrogen`)、日本語・英語の生成・再生成は Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)。画像認識のモデル選定は2026-12-16のチーム決定（ユーザー共有）。文章生成モデルは前版を維持。

ER-14の5項目と認識状態は維持。D6/M6は実プロジェクトとモデル別の枠を予約し、共有枠がある場合も同時に予約する。ER-21 `call_kind` とER-23経由のER-22 `model_scope` により処理と枠の対応を保持。モデル別のアプリ安全枠（少なくともRPD）を実モデルIDで必ず用意し、共有枠は別の識別子で保持する。予約時にモデル・プロジェクトを固定し、送信直前に一致を検証。不一致・設定不足は送信せず既存契約で予約を精算する。失敗・UNKNOWNは既存の保守的計数を維持。画像認識は再生成3回枠を消費しない。 新しい論理エンティティは不要。

詳細・検証計画は `AI設計統合契約_v0.2.md` と `gemini-prompt-design.md` v0.12を参照。チーム決定済みのモデル選定以外の新規設定・実測値・従来未決事項は承認・PoC前。過去の行番号・検証記録は旧版時点の記録であり現版の検証結果ではない。
