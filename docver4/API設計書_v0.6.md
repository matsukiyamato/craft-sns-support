# API設計書（匠つむぎ）v0.6

> 2026-12-16 Hydrogen画像認識反映版。画像認識は Gemini 4 Hydrogen (`gemini-4-hydrogen`)、日本語・英語の生成・再生成は Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)。画像認識のモデル選定は2026-12-16のチーム決定（ユーザー共有）。文章生成モデルは前版を維持。 gemini-prompt-design.md v0.12 と AI設計統合契約_v0.2.md をAI関連の現行契約として参照する。旧版の検証・履歴は当時の記録。非AIの残確認事項は今回確定しない。チーム承認・実API検証前。授業版はスマホのみ（A01回答）、Pagesは授業後（質問票1章）。旧Web/Cookie等の非AI契約は別途改訂対象。


> 2026-12-14 横断レビュー改訂案（原本：`API設計書_v0.3_修正版(3).md`）。既存の業務要件とレビュー済みUIを維持し、内部契約・具体値はチーム承認前。元文書の過去の検証記録・改訂履歴は当時の記録。現版の参照ファイル・修正理由・検証範囲は `基本設計整合性確認書_v0.1.md` と `レビュー対象・改訂版マニフェスト.md` を参照。

- 改訂日：2026年12月16日
- 状態：基本設計ドラフト／チームレビュー前（API契約の承認はU14）
- 基準：要件定義書ver3.3.md、データフロー図_v0.4.md、E-R図_v0.4.md、テーブル設計図_v0.4.md、テーブル定義書_v0.4.md、API設計書.md（旧v0.2）
- 技術前提：Python / FastAPI / Uvicorn、SQLite / SQLAlchemy / Alembic（推奨・暫定、U13/U14）、REST、JSON、multipart/form-data。元資料の23テーブルを維持する。
- 対象：ローカル実動作版。GitHub Pages模擬版とは完全に分離する。
- 改訂目的：旧9テーブル案と現行物理設計の差異を解消し、手動保存、版管理、ID変換、画像認識、日英生成、AI利用枠、認可・削除を統一する。新規契約は設計提案であり未決定事項を承認済みにしない。

## 1. 共通ルール

### 1.1 ベース・入出力

- ベースパス `/api/v1`（`GET /health` のみ例外）。JSON UTF-8、画像登録はmultipart/form-data、画像表示は画像バイナリ。
- 日時はDBと同じUTC固定桁ISO 8601 `YYYY-MM-DDTHH:MM:SS.sssZ`。画面で日本時間等に変換する。確認日の表示はU02。
- 既存レスポンスの `id`、`craft_id`、`sns_targets`、`summary`、`status`、`recognition_confirmed`、`texts` 等は可能な限り維持する。APIのDTO（転送用データ）とDBの行は別物とする。
- 入力で許可した項目のみ受け付ける。所有者ID、回数、認識状態、確認状態、版番号の更新値、保存日時をクライアントに設定させない。未知の入力フィールド・不正な列挙値は422。PATCHの省略項目は変更しない。nullの可否は各項目定義に従う。
- 空配列とnullは区別する。未生成本文はレコードなし（textsに含まない）、登録済みで不明な任意工芸情報はnull。エラーは1.4の形式。

### 1.2 認証・認可（U11/U14）

- サーバー側セッション案を維持。ログイン成功時に新しい暗号学的乱数トークンを発行し、`auth_sessions.token_digest` のみ保存。Cookieにトークンを設定（HttpOnly、SameSite=Laxを候補、HTTPSではSecure必須、期限とPathを制限）。本番相当の運用はHTTPS。HTTPのローカル実機検証は別設定・限定ネットワーク・合成データを前提とし、例外設定を公開環境に持ち込まない。
- 認証要否は3章。認証なし・期限切れ・失効は401。認証済みでも他人の投稿・版・画像・操作は404。所有権は `posts.user_id` からサーバーが判定し、画像の直接指定時も版と資産が同一投稿に属することを検証。認証セッション・ハッシュ・保存パス・秘密情報は返さない。
- 同一オリジン配信を推奨。別オリジンの開発時は許可オリジンを明示、credentialsを許可し、ワイルドカードを使わない。Cookie認証の状態変更ではCSRF対策必須。暫定案：Originの完全一致検査と、JSON/multipartを含めカスタムヘッダー `X-CSRF-Token` を検証。トークンはセッションに結び付け、ログイン/GET auth/meのJSONで返す（サーバー秘密鍵でセッションに結び付けて検証する方式候補、追加DB列不要）。ログイン・登録にもOrigin検査と非単純リクエストの強制などログインCSRF対策を適用する。具体方式はU11。CSRF失敗は403、未認証は401。
- ログイン試行制限、Cookie失効、セッション期限、アカウント削除時の再認証はU11で確定。安全設定未決定のまま実ユーザーへの提供を行わない。

### 1.3 ID・版競合・二重要求

| API表記 | 物理保存・変換 |
|---|---|
| `id`（ユーザー） | `users.user_id` UUID |
| `craft_id` | 既存契約に合わせ外部コード mino / kutani / tokoname。`crafts.craft_code` MINO/KUTANI/TOKONAMEを解決し内部UUIDを使う。内部UUIDはAPI入力に混在させない |
| `id` / `post_id`（投稿） | `posts.post_id` UUID、版をまたいで同一 |
| `version_id` | `post_versions.version_id` UUID、コピーで新規発行 |
| `image_id` / `images[].id` | `post_images.post_image_id` UUID（版内画像）。`image_assets.asset_id` と区別 |
| `sns` | instagram→IG、facebook→FB |
| `lang` | ja→JA、en→EN |
| `recognition_status` | pending→UNPROCESSED、processing→PROCESSING、success→SUCCESS、failed→FAILED、invalidated→INVALID |

- 版取得・更新のレスポンスは `revision_token` と同じ値の `X-Revision-Token` ヘッダーを返す。トークンは版IDと `edit_seq` に対応する不透明な値。再生成回数などのライブ情報が変化しても版自体が変わらない場合があるため、HTTP表現全体のETagとはせず、アプリ専用の版競合検出トークンとする。通常の作業版更新・AI処理・手動保存・確定保存・画像変更・再編集・破棄では対象版の `X-Expected-Revision` を必須とする。欠落428、古い版412。再編集・破棄・投稿削除・自己申告の対象規則は4章。現在版を再取得してユーザー確認後に再操作する。履歴一覧では各行にSAVEDのトークンを返す。
- 変更ごとに作業版 `edit_seq` を増加させる（確認・AI状態等の変更も含む）。実質無変更のPATCH・認識確認を再実行した場合は番号・確認日時を変更しない。確認済みの版で状態だけを変更する場合は確認条件の成立を再検証し、維持可能なときに限りconfirmed_edit_seqを同期し、それ以外は解除する。内容変更時には確認を解除し、必要な認識・翻訳・同意も更新する。古い版IDの画像編集は禁止。確認だけの状態変更で既存の本文・画像が変わらない場合も競合検出のため版トークンを更新する。
- AIの認識・生成・翻訳要求は `Idempotency-Key`（利用者操作ごとに新UUID、通信再送では同じ値）を必須とする。`ai_operations` の `(post_id, request_key)` 一意制約で重複を防ぐ。`input_revision_ref` には版ID、要求時の編集番号（版トークン照合用）、実行開始時の編集番号、操作対象画像IDまたはSNS/言語、必要なJA版番号と上書き確認の照合用識別値のみを保持。予約・開始時の状態変更でedit_seqを進める場合は、その操作自身が進めた番号を採用照合用に記録する。本文・画像・秘密は保持しない。キーの再利用で異なる要求なら409。
- 同じキーの再送は自動で行わない。既存操作がない場合、通常の条件を満たせば初回送信を起こし得るため読み取り専用照会ではない。操作IDが不明な場合は利用者に明示し、同一入力・同一キーによる手動再送を許可する案（U12/U14）。同じキーの再送は本人確認後、現在版の一致検証より先に既存操作を検索し、当初の要求の版トークン・対象・種別・上書き確認との一致を検証する。元画像の版内IDが失効した場合も、本人の投稿に紐づく元の操作を識別できる範囲で照合し、識別できない要求は404として再実行しない。実行中は409 PROCESSING_IN_PROGRESSとoperation_id、終了済みは409 OPERATION_ALREADY_HANDLEDと操作状態・現在版の再取得先を返す。Geminiを再呼出ししない（旧応答本文の完全再現は保証しない）。同一投稿のAI並列実行は暫定で禁止し、処理中の内容更新・保存・再編集も409とする。取消・削除は4.8/6章。初回投稿作成の二重クリック抑止は画面側で行い、通信結果不明時の自動再作成は禁止（永続的な作成冪等性はU14の検討事項）。

### 1.4 エラー形式

```json
{
  "error": {
    "code": "PHOTO_LIMIT_EXCEEDED",
    "message": "写真は最大10枚まで登録できます。",
    "details": {}
  }
}
```

- 7章のコードを使用。FastAPI/Pydanticの既定エラーも変換し、入力値・内部例外・保存パス・上流レスポンスをそのまま返さない。detailsは項目名、画像ID、原因コード、制限値、残回数、operation_id等の安全な値に限る。
- 失敗時は作業中の写真・概要を保持。成功済み本文・タグはAI失敗・取消・遅延応答で変更しない。履歴への保存失敗時は旧SAVEDを保持する。
- `Cache-Control: no-store` を認証・投稿・画像・AI操作レスポンスに付与。204は本文なし。リクエストサイズ、画素数、処理時間、文字列の安全上限をサーバーで設定（U11/U12/U13）。未確定でも無制限運用にしない。

### 1.5 ログ・秘密情報

- ログは安全なエラー分類・処理時間・相関ID等のみ。ユーザー名、認証情報、Cookie、CSRFトークン、APIキー、画像、本文、概要、工芸情報の平文、リクエスト/レスポンス全文、検索語を記録しない。アクセスログ・例外ログ・SDKログも対象。工芸情報をログに保存しない方針を優先する。
- 認証専用Repository・業務専用Repository・送信専用DTOを分離し、Gemini SDK呼出はM7だけ。登録・ログインはGemini呼出0回。AI処理は認証列を取得せず、業務入力に内部ID・Cookie・認証情報を含めない。禁止項目検出は422 VALIDATION_ERROR、内部DTO違反は安全な500（送信0回）。
- APIキーはバックエンドのみ。保管方式はU10で確定し、Codexに実値を読ませない。工芸情報は定義書の暗号文BLOB案を参照し、復号後に必要な項目だけを返す。暗号化・鍵管理の未承認時は実データ投入を禁止する。

## 2. データモデル（DTOと23物理テーブルの対応）

### 2.1 対応一覧

旧v0.2の9テーブルは物理設計として廃止し、APIの論理データ構造として必要な項目だけを以下に対応させる。物理名、キー、型、制約はテーブル定義書v0.4を優先する。

| ER | 物理テーブル | DFD | APIでの役割 |
|---|---|---|---|
| ER-01 | crafts | D2 | 工芸コード/UUID、READY判定 |
| ER-02 | craft_items | D2 | 17本文項目の種別・順序 |
| ER-03 | craft_item_texts | D2 | 日英本文・確認/翻訳状態 |
| ER-04 | craft_sources | D2 | 出典名・URL・確認日 |
| ER-05 | craft_text_sources | D2 | 項目本文と複数出典の関連 |
| ER-06 | craft_rep_images | D2 | 許諾済み代表画像・出典 |
| ER-07 | users | D1 | ユーザー・選択工芸・PWハッシュ |
| ER-08 | auth_sessions | D1 | token_digest・期限・失効 |
| ER-09 | posts | D3/D5 | 不変投稿ID・所有者・工芸 |
| ER-10 | post_versions | D3/D5 | WORKING/SAVED・概要・状態・編集番号 |
| ER-11 | post_targets | D3/D5 | SNS選択 |
| ER-12 | image_assets | D4 | 元ファイル・形式・容量・保管参照 |
| ER-13 | post_images | D3/D4/D5 | 版内画像ID・順序・資産参照 |
| ER-14 | image_recognitions | D3/D5 | AI抽出値・本人修正・認識/確認 |
| ER-15 | post_consents | D3/D5 | 4項目同意・対象識別・確認日時 |
| ER-16 | post_captions | D3/D5 | SNS×言語本文・日英版番号 |
| ER-17 | caption_tags | D3/D5 | タグと順序 |
| ER-18 | post_self_reports | D5 | 投稿済み本人申告の有無・日時 |
| ER-19 | regen_counters | D6 | 投稿・計数範囲ごとの上限/使用/予約 |
| ER-20 | ai_operations | D6 | AI操作・冪等キー・入力版・再生成計数状態 |
| ER-21 | ai_calls | D6 | 実呼出の予約・送信・結果・安全エラー |
| ER-22 | ai_quota_buckets | D6 | 契約/モデル/期間/指標ごとの枠 |
| ER-23 | ai_call_quotas | D6 | 実呼出と複数枠の関連・計数状態 |

### 2.2 投稿DTO（例：入力途中のWORKING）

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "craft_id": "mino",
  "version_id": "22222222-2222-4222-8222-222222222222",
  "version_role": "WORKING",
  "edit_seq": 2,
  "revision_token": "example-revision-token",
  "has_saved_version": false,
  "has_working_version": true,
  "sns_targets": ["instagram"],
  "summary": "春をイメージした小鉢",
  "ai_instruction": null,
  "english_requested": false,
  "status": "DRAFT",
  "self_posted": false,
  "self_posted_at": null,
  "recognition_confirmed": false,
  "consents": {
    "send_to_external_ai": false,
    "free_tier_data_use": false,
    "image_usage_rights": false,
    "no_personal_or_secret": false
  },
  "consent_valid": false,
  "images": [],
  "total_size_bytes": 0,
  "texts": [],
  "regeneration": [{"scope":"IG","limit":3,"used":0,"reserved":0,"remaining":3}],
  "created_at": "2026-12-09T12:00:00.000Z",
  "updated_at": "2026-12-09T12:01:00.000Z",
  "saved_at": null,
  "confirmed_at": null
}
```

scope IG/FB・上限3回はAI設計v0.10の決定記録を反映。日英共通、チーム承認前。

| API項目 | 保存先・計算規則 |
|---|---|
| summary / ai_instruction / english_requested / status / updated_at | post_versions.description / ai_instruction / english_requested / post_state / updated_at |
| sns_targets | post_targets.platformをAPIコードに変換 |
| recognition_confirmed | 画像1枚以上、全画像に認識行あり、全SUCCESSかつuser_confirmed=1の場合のみtrue。postsに列を追加しない |
| consents | post_consentsの4列へ対応（2.3） |
| consent_valid | 4列が1、confirmed_atあり、consent_scope_refが現在の送信対象に一致 |
| self_posted / self_posted_at | post_self_reports行の存在 / reported_at。投稿ID全体の本人申告でSNS成功ではない |
| total_size_bytes | 当該版のpost_imagesからimage_assetsの容量を合計 |
| texts | post_targets→post_captions→caption_tags、タグは順序昇順 |
| needs_retranslation | ENのtranslation_stateがNEEDS_REVIEW、対応JAなし、またはsource_ja_revisionとJA.content_revision不一致ならtrue。JAはfalse |
| texts[].confirmed | 版のpost_state=CONFIRMED、confirmed_edit_seq=edit_seq、confirmed_atあり、対象本文が当該版の確認対象の場合のみtrue。SNS単位の独立確認は保留U08 |
| regeneration | regen_countersの現在値から算出。remaining=max(0,limit_value-used_count-reserved_count)。版をまたいで共通 |
| has_saved_version / has_working_version | 同一post_idのSAVED / WORKING存在確認（導出値、追加列なし。U14契約案） |

DTOは対象版ごとに返す。WORKINGの変更がSAVEDの本文・確認済み表示へ波及しない。再生成回数と本人申告は投稿単位のライブ情報であり保存時点のスナップショットではない。WORKINGに表示する場合もSAVEDへの申告であることを明記し、未保存の編集内容が投稿済みだと表示しない。SAVED一覧の検索・状態はSAVEDのみ使用する。

### 2.3 同意DTO

| APIキー（旧契約維持） | post_consents列 |
|---|---|
| send_to_external_ai | external_ai_understood |
| free_tier_data_use | free_tier_data_use_understood |
| image_usage_rights | image_rights_confirmed |
| no_personal_or_secret | no_sensitive_information |

4項目は全量指定。未入力はfalse。すべてtrueで利用者が明示確認した場合のみ、サーバーが確認日時と対象識別子を生成する。暫定U09：同意対象の画像集合・送信予定概要・追加指示・送信予定のユーザー由来情報・説明文/規約版を照合し、変更時は対象同意を失効させる。認識結果/本文/タグの変更が新たな外部送信に関わる場合も再確認対象とする。AI処理結果の受信で同意済みの送信内容を遡及的に無効化するのではなく、次の送信前に必要な対象を再確認する。最終確認では現在の内容と必要な同意が有効であることを検証。4項目を再確認する際は新しい外部送信の対象（画像、認識修正、概要、必要に応じて翻訳用のJA等）を画面に明示する。暫定では現在版の必要な送信材料全体に対する同意を一つの識別子で管理し、送信材料が更新された場合はPATCHで再確認を受け付ける。送信範囲の識別方法はU09/U10で確定、原文を識別子に含めない。

**U09の統一案（承認前）**：認識に送る画像集合・説明文版、JAに送る概要/追加指示/工芸/認識実効値、ENに送るJA本文/タグ等の送信対象を区別する。現DBの単一consent_scope_refは現在必要な材料全体を照合する案を維持する。AI結果取得で過去送信を遡って無効扱いにしないが、次の外部送信に新しい認識値やJAが入る場合はPATCH 11で対象を示して再確認する。最終確認の同意不足はS10で理由を表示し、S09（又はS05）へ戻って再確認する。確認済み保存のためだけにGemini再送はしない。実装する識別方式と再同意条件はU09/U10承認後。

### 2.4 画像・認識DTO

```json
{
  "id": "33333333-3333-4333-8333-333333333333",
  "filename": "sample.jpg",
  "size_bytes": 123456,
  "mime": "image/jpeg",
  "sort_order": 1,
  "content_url": "/api/v1/images/33333333-3333-4333-8333-333333333333/content",
  "recognition_status": "success",
  "recognition": {
    "ai_features": {"object":"茶碗","colors":["緑"],"shape":"円形","pattern":null,"texture":"光沢"},
    "user_features": {"object":"小鉢","colors":["深緑"]},
    "effective_features": {"object":"小鉢","colors":["深緑"],"shape":"円形","pattern":null,"texture":"光沢"},
    "user_confirmed": true
  }
}
```

- APIの画像IDはpost_image_id。元画像のasset_idと保管参照は内部利用。画像関連IDは保存/再編集時に新規発行するので、古い画像IDを使わず最新DTOを採用する。
- `filename/size_bytes/mime` はimage_assetsから、sort_orderはpost_images.display_orderから取得。JPEG/PNGをimage/jpeg, image/pngへ変換。
- 認識JSONは定義書4.1に統一する暫定契約。object/shape/pattern/textureは文字列またはnull、colorsは文字列配列またはnull。成功時のAI値は5キーを含むオブジェクト。未認識時はai_features/effective_features=null、user_featuresはnullまたは差分オブジェクト。5キーの型を維持し、AI出力は各項目30コードポイント以内（colorsは配列要素の文字数合計30以内という補完案）。不明はnull。手動修正の上限はU12で承認する。差分のキーなしはAI値、明示nullは不明/値の削除。修正は元AI値を変更しない。素材・技法・産地等の推測を抽出事実にしない。

### 2.5 本文DTO

```json
{
  "sns": "instagram",
  "lang": "ja",
  "body": "春の食卓に彩りを添える小鉢です。",
  "hashtags": ["#美濃焼", "#小鉢"],
  "content_revision": 1,
  "source_ja_revision": null,
  "needs_retranslation": false,
  "confirmed": false,
  "validation": {"character_count": 26,"hashtag_count":2,"limit_status":"UNCONFIGURED","violations":[]}
}
```

文字数は4.5の暫定整形規則でUnicodeコードポイントを数えた説明例。実装では確定した規則による実測値を返す。`body`にはタグ欄を重複させない。タグは行として順序保存。APIのhashtagsは先頭#付き、物理caption_tags.tag_textは先頭#を除いた値とする暫定案。先頭#1個を除去・出力時に1個付与、空タグ・二重#は422。重複・許容文字等の詳細はU05。日英併記はDTOから組み立て、合成本文を別テーブルに保存しない。英語はJA版番号を参照する。未確定の出力条件はU06。

## 3. エンドポイント一覧

`/api/v1` を省略して記載（healthのみルート直下）。旧24件はパスとメソッドを維持。追加は7件（A1〜A7）。認証欄の「要」は所有権検証を含む。

| ID | メソッド / パス | 認証 | 成功 | FR / P |
|---|---|---|---|---|
| 0 | GET /health | 不要 | 200 | 運用 |
| 1 | POST /auth/register | 不要 | 201 | FR-08/P1 |
| 2 | POST /auth/login | 不要 | 200 | FR-08/P1 |
| 3 | POST /auth/logout | 要 | 204 | FR-08/P1 |
| 4 | GET /auth/me | 要 | 200 | FR-08/P1 |
| 5 | DELETE /auth/account | 要 | 204 | FR-08/P1,P7 |
| 6 | GET /crafts | 不要 | 200 | FR-09/P2 |
| 7 | GET /crafts/{craft_id} | 不要 | 200 | FR-09/P2 |
| 8 | POST /posts | 要 | 201 | FR-01,06/P3 |
| 9 | GET /posts | 要 | 200 | FR-06/P7 |
| 10 | GET /posts/{post_id} | 要 | 200 | FR-06,07/P7 |
| 11 | PATCH /posts/{post_id} | 要 | 200 | FR-01/P3 |
| 12 | DELETE /posts/{post_id} | 要 | 204 | FR-06/P7 |
| 13 | POST /posts/{post_id}/images | 要 | 201 | FR-01/P3 |
| 14 | PATCH /posts/{post_id}/images/order | 要 | 200 | FR-01/P3 |
| 15 | DELETE /images/{image_id} | 要 | 200 | FR-01/P3 |
| 16 | POST /images/{image_id}/recognize | 要 | 200 | FR-02/P4,P8 |
| 17 | PATCH /images/{image_id}/recognition | 要 | 200 | FR-02/P4 |
| 18 | POST /posts/{post_id}/recognition/confirm | 要 | 200 | FR-02/P4 |
| 19 | POST /posts/{post_id}/generate | 要 | 200 | FR-03/P5,P8 |
| 20 | POST /posts/{post_id}/translate | 要 | 200 | FR-04/P5,P8 |
| 21 | PATCH /posts/{post_id}/texts/{sns} | 要 | 200 | FR-05/P6 |
| 22 | POST /posts/{post_id}/confirm | 要 | 200 | FR-05,06/P6 |
| 23 | POST /posts/{post_id}/self-posted | 要 | 200 | FR-06/P7 |
| A1 | POST /posts/{post_id}/save | 要 | 200 | FR-06/P6 |
| A2 | POST /posts/{post_id}/resume | 要 | 200 | FR-06/P7 |
| A3 | DELETE /posts/{post_id}/working | 要 | 200 | FR-06/P7 |
| A4 | GET /images/{image_id}/content | 要 | 200 | FR-01,05,06,07/P3,P6,P7 |
| A5 | GET /crafts/{craft_id}/images/{image_id}/content | 不要 | 200 | FR-09/P2 |
| A6 | GET /posts/{post_id}/operations/{operation_id} | 要 | 200 | FR-02〜04/P4,P5,P8 |
| A7 | POST /posts/{post_id}/operations/{operation_id}/cancel | 要 | 200 | FR-03,04・NFR/P4,P5,P8 |

A4/A5は画面内表示に必要な画像取得であり、FR-07のダウンロード機能の採用を意味しない。A6/A7は通信断・取消時の整合性のための提案。P8は内部サービスとし、利用枠を直接編集する公開APIを作らない。3章のパスにない更新機能は初期版に追加しない。

## 4. エンドポイント詳細

以下、更新APIは1.3の版照合・CSRF・認可規則を適用する。作業版を変更した成功応答には最新WORKING DTOとX-Revision-Tokenを返す（画像・AI処理の追加情報は併記）。SAVEDの応答は `saved`、WORKINGは `working` として明示する複合応答も使用する。エラーは7章を参照。

### 4.1 稼働確認・認証（FR-08）

#### GET /health（0）
- `200 {"status":"ok"}`。プロセス稼働確認のみ。秘密・DBパス・モデル設定・内部例外を返さずGeminiは呼ばない。DB/AI準備状況の別の監視契約はU14。

#### POST /api/v1/auth/register（1）
- 入力：`{"username":"tokoname_kobo","password":"********","password_confirm":"********","craft_id":"tokoname"}`。
- username一意、PW一致、対象工芸コード1種かつREADYを検証。パスワード規則はU11未確定。旧8文字案は撤回し、セキュリティ設計書6.1の15〜128文字候補に統一する（確定値ではない）。承認済み設定なしに実登録を許可しない。Argon2id候補でハッシュ化し、usersにUUID・工芸内部UUID・日時と保存。平文・確認PWは保存しない。
- 成功201：`{"id":"<user UUID>","username":"tokoname_kobo","craft_id":"tokoname"}`。登録直後は自動ログインなし（旧案維持、U11）。重複422 USERNAME_TAKEN（並行登録時のUNIQUE違反も変換）、未選択422 CRAFT_NOT_SELECTED、不正コード422 VALIDATION_ERROR、未準備503 CRAFT_DATA_UNAVAILABLE。

#### POST /api/v1/auth/login（2）
- 入力：username、password。本人照合成功でauth_sessionsへ新規発行。200：`{"user":{"id":"<UUID>","username":"...","craft_id":"mino"},"csrf_token":"<opaque>"}` とSet-Cookie。ユーザー有無とPW誤りは同じ401 INVALID_CREDENTIALS。試行制限429 RATE_LIMITED。

#### POST /api/v1/auth/logout（3）
- 現セッションを失効、Cookie削除。204。既に失効の場合は共通401（画面はローカルの認証状態も消去）。

#### GET /api/v1/auth/me（4）
- 200：ログインと同じuser/CSRF情報。認証情報の更新に用いる。工芸の変更APIなし（U01）。

#### DELETE /api/v1/auth/account（5）
- 本人の全投稿、版、画像ファイル、同意、本文タグ、認識、関連個人データを削除し、全セッションを失効。6.4の削除順を適用。再認証の契約はU11。暫定では直近の再認証を要求し、確定までは実データの削除機能を公開しない。成功204のみ完了扱い。SNSの実投稿は変わらない。

### 4.2 工芸品情報（FR-09）

#### GET /api/v1/crafts（6）
- 200：`{"items":[{"id":"mino","name":"美濃焼","en_name":"Mino ware","region":"岐阜県","image_url":null,"overview":null}]}`。例は1件のみ、実際はREADYの対象3種。公開許諾・根拠のある情報だけを返す。登録画面は3種すべての準備が済んでから提供。不足時は503 CRAFT_DATA_UNAVAILABLE（開発用の仮データを実情報として返さない）。

#### GET /api/v1/crafts/{craft_id}?lang=ja（7）
- langはja/en、既定ja。対象コードを内部UUIDへ変換し、READYと確認済み本文・出典・許諾を検証。英語の未確認・要確認の内容は正式情報として返さない。必須の歴史・特徴等が不足する場合503。任意未登録はnullまたは空配列。工芸品一般情報であり作品固有の事実を示さない。
- 旧表示項目を維持し、複数出典・代表画像・項目別確認日を追加。source単数は廃止しsourcesへ移行。glossaryは物理本文の構造化形式未確定のため、下記ではterm/descriptionの組を例示し、復号後の保存形式と厳密な対応をU02で確定する。テキストを根拠なく分割しない。

```json
{
  "craft_id":"mino", "lang":"ja", "name":"美濃焼", "reading":"みのやき",
  "region":"岐阜県", "overview":null, "image_url":null,
  "history":"<確認済み本文>", "features":"<確認済み本文>",
  "styles":[], "materials":null, "techniques":null, "glaze_decoration":null,
  "representative_products":null, "usage":null, "care":null,
  "cultural_background":null, "designation":null, "glossary":[], "keywords":[],
  "sources":[{"id":"<source UUID>","name":"<出典名>","url":"<出典URL>","checked_at":"2026-12-09T00:00:00.000Z"}],
  "item_evidence":[{"item_id":"<item UUID>","item_kind":"HISTORY","source_ids":["<source UUID>"],"checked_at":"2026-12-09T00:00:00.000Z"}],
  "representative_images":[], "verified_date":null
}
```

- 例は契約説明用であり工芸情報の調査・登録結果ではない。NAME/READING/REGION/SUMMARY/HISTORY/FEATURES/STYLE/MATERIAL/TECHNIQUE/DECORATION/PRODUCT/USAGE/CARE/CULTURE/DESIGNATION/GLOSSARY/KEYWORDを17本文種別に対応。STYLE/GLOSSARY/KEYWORDは複数行のdisplay_orderを維持。その他複数可能な種別の集約方式（連結/配列）はU02で決め、根拠の関連を失わない。代表画像・出典・確認日は専用行から取得し20項目を網羅する。
- `representative_images` の要素は id（representative_image_id）、url（A5）、rights_holder、license_note、source_id、checked_at、display_order。PERMITTEDかつ表示許諾有効のもののみ。image_urlは先頭の許諾済み画像、なければnull。`verified_date` は代表確認日の算出規則が未確定なので暫定null、項目ごとのchecked_atは返す。工芸情報編集API・自動収集なし。管理者画面は追加しない（U02）。

#### GET /api/v1/crafts/{craft_id}/images/{image_id}/content（A5）
- READY工芸・同一工芸の画像・PERMITTED・有効な許諾を確認した上で画像バイナリを200で返す。その他404。安全な保存参照を復号し、固定ルート内の管理済みファイルから読む。許諾対象外の画像・内部パスを公開しない。

### 4.3 投稿・入力・画像（FR-01/06）

#### POST /api/v1/posts（8）
- 入力：`{"sns_targets":["instagram"],"summary":"…","ai_instruction":null,"english_requested":false}`。SNSは1〜2種、重複不可。概要は任意（null可、400コードポイント以内）。ai_instructionは任意（null可、200コードポイント以内）。超過は422 VALIDATION_ERROR、切り捨てない。工芸はユーザーの登録済み選択から解決。英語生成は任意、english_requestedは希望フラグ（既定false）。
- posts、WORKING、post_targetsを同一トランザクションで作成。DRAFT/edit_seq=0、必要な再生成枠をサーバー設定から作成。201 WORKING DTO。**初回作成は作業領域確保であり、履歴への手動保存ではない。** 写真登録・AI実行前に作成してよい。SAVEDは作らない。

#### GET /api/v1/posts（9）
- 4.7参照。SAVEDのみ。作業版のみの投稿は一覧に出さない。

#### GET /api/v1/posts/{post_id}?version=saved（10）
- versionはsaved/working（既定saved）。本人の指定版を取得、存在しなければ404。SAVEDから作業版へ自動コピーしない。作業再開はA2。返却は2.2の投稿DTOとX-Revision-Token。

#### PATCH /api/v1/posts/{post_id}（11）
- 入力：sns_targets、summary、ai_instruction、english_requested、consentsの変更対象のみ。英語本文破棄時に限り補助確認フィールドdiscard_english_confirmedを受理（永続列ではない、U06）。投稿の工芸・所有者は変更不可。WORKING限定。変更後のSNS制限で全画像再検証し、超過なら422 PHOTO_LIMIT_EXCEEDED・変更全体を拒否。
- 投稿先削除は作業版のpost_targetsと関連本文・タグを削除する。SAVEDと再生成枠/操作記録は変更しない。再追加で再生成制限を初期化しない。英語希望falseへの変更時は作業版のEN本文を明示確認後に削除する案（U06、`discard_english_confirmed:true` が必要、未承認なら変更拒否）。旧保存版は維持。
- summary/ai_instructionの上限を作成時と同じに検証。追加指示変更も送信材料変更として同意・最終確認を解除し、既存生成物を最新入力由来とみなさない。変更に応じてedit_seq・最終確認・翻訳・同意を更新。送信対象の変更と同意が同一リクエストなら変更後対象に対する明示確認とする。200 WORKING DTO。

#### POST /api/v1/posts/{post_id}/images（13）
- multipartフィールド `files`（複数）、X-Expected-Revision必須。送信案内はアップロード前に表示。アップロードはサーバー内保存であり、Gemini呼出しはしない。
- JPEG/JPG/PNG、実形式・MIME・拡張子、破損（Pillowによる検証と実デコード）、画素・リクエストサイズを検証。1枚IG/両方8MB、FBのみ10MB、合計最大10枚。MB換算・最大画素はU12（アプリ独自登録制限でありSNS公式上限ではない）。追加後の全画像を検証し、合計容量は実バイトから計算する。未設定の安全上限では実アップロードを許可しない。
- 全件受理または全件失敗。サーバー生成IDでファイルを安全な領域にステージングし、image_assets・post_images・image_recognitions（UNPROCESSED）を一体登録。原名は表示用のみ。失敗時は新規ファイルを清掃。ファイルとDBの原子性は6.4参照。
- 追加後の認識本人確認・最終確認・送信対象同意を更新。201：`{"working":<投稿DTO>,"added_image_ids":["<post_image UUID>"]}` とX-Revision-Token。画像認識未完了でも手動下書き保存は可能。

#### PATCH /api/v1/posts/{post_id}/images/order（14）
- `{"image_ids":["<UUID>","<UUID>"]}`。当該WORKINGの全画像を重複なしで列挙、欠落・異物は422/404。順序を1から連続値に更新。UNIQUEを壊さないよう、順序変更は版内関連・認識行を一時退避して同一トランザクションで再構成する等の実装を採用（中間順序11以上は禁止）。IDを維持する実装を優先。認識本人確認・最終確認解除。200 WORKING DTO。

#### DELETE /api/v1/images/{image_id}（15）
- WORKINGの版内関連と認識行を削除、残画像の順序を詰め、認識本人確認・同意・最終確認を解除。画像資産はWORKING/SAVEDの参照がゼロになった場合のみ安全に削除。SAVEDの画像は直接削除しない。200 WORKING DTO。差替は削除＋新規登録で、同じasset_idへの上書きは禁止。

#### GET /api/v1/images/{image_id}/content（A4）
- 認証・所有者・版所属・同一投稿内の資産参照を検証し、画像を200で返す。Content-Typeは検証済みJPEG/PNG、Content-Disposition:inline、nosniff、no-store。元のファイル名や保管パスをURLに使用しない。欠落・他者・削除済みは404（DBにあるが実体欠落の場合は安全なエラーを返し整合性修復対象とする）。画像を公開静的ディレクトリに置かない。

### 4.4 画像認識（FR-02）

#### POST /api/v1/images/{image_id}/recognize（16）
- 入力 `{}`。X-Expected-Revision、Idempotency-Key必須。本人のWORKING、対象画像1枚、同意4項目と現在の対象、元画像の安全性、無料枠を検証。対象はUNPROCESSED/FAILED/INVALID。認識成功済みの画像を理由なく再認識しない（必要なら画像差替またはU12で別途承認）。
- P8で操作・実呼出・枠を予約してからPROCESSING、Gemini 4 Hydrogen（`gemini-4-hydrogen`）に対象画像1枚を送る。クライアントは10枚まで1枚ずつ順に呼び、前回応答の新しいX-Revision-Tokenを使う。SDK自動再試行は禁止。結果JSONを検証し、現在版・操作と一致した成功だけSUCCESS/ai_features/recognized_atへ更新、user_featuresと確認はリセット。失敗時FAILED、写真保持、手動再試行可。未知結果は6章に従う。
- 200：`{"operation":<操作DTO>,"working":<投稿DTO>}`。認識結果・元のAI値・本人修正・実効値を返す。失敗時502/503/429/409等。AIを呼んでいない検証失敗では既存認識状態を不要に変えない。AIエラーで作業版の状態が変わった場合は再取得URLを返し、クライアントは最新トークンを取得してから再試行する。

#### PATCH /api/v1/images/{image_id}/recognition（17）
- SUCCESSのWORKINGのみ。`{"fields":{"colors":["深い緑色"],"shape":"角皿"},"reset_fields":[]}`。fieldsは2.4のキーの部分更新。reset_fieldsはAI値へ戻すキーの配列、fieldsとの重複禁止。旧v0.2のcolor文字列は廃止しcolors配列へ統一。nullは明示的な不明値、reset_fieldsは修正差分からキーを削除する。
- AI値は保持。本人修正後は投稿内の認識本人確認を解除して最新結果の確認を求める。最終確認解除、必要な再同意、既存英語を要再確認とする。200 WORKING DTO。

#### POST /api/v1/posts/{post_id}/recognition/confirm（18）
- 入力 `{"confirmed":true}`（本人の明示操作）。画像1枚以上、全画像にSUCCESSの認識行と有効なAI値があることを検証。対象全行のuser_confirmed=1、confirmed_atを設定する。未完了は422 RECOGNITION_INCOMPLETE、detailsに該当画像IDと状態を返す。0枚も拒否。200 WORKING DTO。
- 画像の追加・削除・並べ替え・差替・認識結果変更は当該WORKINGの確認フラグと時刻を解除する。別のSAVEDには波及させない。

### 4.5 日本語生成・英語処理（FR-03/04）

#### 共通の生成前条件

API19/20の実モデルは `gemini-3.5-flash-lite`。Hydrogenの認識枠とは別に制御する。

1. 本人のWORKING、現在版、選択済みSNS、必須入力、画像形式/枚数/容量。
2. 画像1枚以上、全画像SUCCESS、全本人確認済み（英語処理にも適用）。
3. 対象への4項目同意と現在の同意範囲。
4. 出典確認済みの工芸情報（日本語先行、英語参照の詳細はU06）。
5. 再生成の場合は上書き確認と残回数。初回と再生成の判定はサーバー側。
6. 無料契約・使用モデル・枠の有効設定、全必要枠を原子的に予約できること。

いずれかを満たさなければGeminiを呼ばない。未認識写真を無視する生成は禁止。出力を採用する前にも現在版・入力参照・認可を検証する。

#### POST /api/v1/posts/{post_id}/generate（19）
- 入力：`{"sns":"instagram","overwrite_confirmed":false}`。再生成の場合はtrue必須。X-Expected-Revision、Idempotency-Key必須。1論理操作につき1 SNSの日本語。
- 既存本文、または同じ投稿/SNS/言語で過去に採用された生成操作（SUCCEEDED）を基に初回/再生成を判定する暫定案。削除・SNS再追加・履歴からの再開で再生成枠をリセットしない。初回失敗後の再試行はU05の計数方針による。旧操作記録の保持は再生成制限に必要な期間を確保する。初回・再生成の正式定義はU05。
- 確認済み工芸情報（日本語最大800字、項目単位）＋本人確認済み認識の実効値＋概要400字＋任意追加指示200字を材料とし、一般情報を作品固有の事実にしない。nihongo-lite-for-generation.md のルール本文を毎回固定指示へ挿入（U15権利確認後）。投稿タイトルなし、SNS別の段落変更機能なし。絵文字条件/上限はU05。
- Gemini出力の本文/タグ型、非空本文、許容文字列・個数・安全サイズを検証。生成目安100〜500字・タグ5個前後（上限10）、本文500字超またはタグ10個超は生成制約違反として検出し、技術的上限2,200字/30個以内なら編集用候補として返す案（最終承認待ち）。技術上限超過は502不正応答、旧文保持。SNS上限超過でもユーザーが編集・再生成できるよう、技術上安全な範囲で結果を保持しvalidationで超過を返す。確認済み保存では制限内必須。本文とタグは同一トランザクションで更新。JAのcraft_item_refs_jsonを本文・タグと同時更新し、JA.content_revisionを増加、ENがあればNEEDS_REVIEW、版の確認解除、edit_seq更新、REVIEW_REQUIREDへ。失敗/取消では既存本文タグとその版番号を維持する。
- 200：`{"operation":<操作DTO>,"working":<投稿DTO>}`。残回数・文字数・タグ数はDTO。上限到達422 REGENERATION_LIMIT、上書き同意不足422 OVERWRITE_CONFIRM_REQUIRED、無料枠429 QUOTA_EXCEEDED。

#### POST /api/v1/posts/{post_id}/translate（20）
- 入力：`{"sns":"instagram","overwrite_confirmed":false,"ja_confirmed":true,"source_ja_revision":1}`、X-Expected-Revision、Idempotency-Key必須。共通条件に加えて選択SNSの現在JA非空、english_requested=trueを検証。ja_confirmed=trueと現在のJA.content_revisionに一致するsource_ja_revisionを必須とする（確認操作は今回の補完契約案、永続列なし）。不一致412、未確認422 VALIDATION_ERROR。JA生成時に保存した根拠項目参照を検証して同一項目の承認済みEN情報を取得する。欠損・変更・未確認なら503 CRAFT_DATA_UNAVAILABLE、再選定・送信しない。英語希望は4.3のPATCHで変更する。JA本文なしは422 TEXT_NOT_GENERATED。
- ENは任意の別呼出で、本人確認済み現在JA本文/タグを意味・事実を保って自然な英語にする。JAで採用した工芸項目セットの確認済み英語版・正式表記のみ必要範囲で参照する（集合の厳密な永続管理はU13）。humanizer-lite-for-generation.md のルール本文を毎回固定指示に入れる。投稿×SNSのJA/EN共通3回枠、初回各言語別扱い。旧ENの再翻訳も再生成として同じ枠を消費する。失敗時計数は既存成功採用案を維持、最終承認U05。
- 成功時のみEN本文と全タグを同一トランザクションで更新、content_revision増加、source_ja_revisionを現在JAのcontent_revision、translation_state=CURRENT、確認解除・edit_seq更新。失敗・取消時はJA/旧ENを維持。200はgenerateと同じ。日本語の更新で古くなった英語を確認済みとしない。

#### 文字数・タグ数・日英表示（U05/U06）

- APIはSNS×言語の文字数とタグ数、必要に応じ日英併記の計測値を算出して返す。本文・改行・タグを含む最終表示文字列を対象とし、暫定では `body + '\n\n' + hashtags.join(' ')`（タグがある場合）、併記はJA表示＋区切り改行＋EN表示。文字単位（Unicodeコードポイント等）、重複タグ、英語併記時の制限・絵文字条件は公式仕様とチーム決定U05/U06に従う。生成目安と技術的な安全上限（本文2,200字・タグ30個）は別。最終保存の本文500字適用範囲（単言語/併記）、絵文字3/5個、公式SNS上限は残確認。暫定数値を公式上限としない。
- validation.limit_statusはOK/EXCEEDED/UNCONFIGURED。超過項目・件数・上限はviolations。設定未確定はUNCONFIGUREDであり合格ではない。実動作版の確認済み保存は上限設定がない場合503 LIMIT_CONFIG_REQUIRED。模擬版の値は実仕様と区別する。

### 4.6 編集・最終確認・手動保存（FR-05/06）

#### PATCH /api/v1/posts/{post_id}/texts/{sns}（21）
- `{"lang":"ja","body":"…","hashtags":["#美濃焼"]}`。body/hashtagsの少なくとも一方を変更。既存の生成済み本文のみ。タグ全置換（順序を維持し個別削除は配列から外す）。手動編集は回数を消費しない。内容更新でcontent_revision増加、JAの本文またはタグが変わればENをNEEDS_REVIEW。EN手動編集は現在JAがあることを確認し、必要な再翻訳状態は勝手に解除しない（暫定では再translateが必要、U06）。
- 確認済み状態を解除、必要な同意の更新、validation計測、200 WORKING DTO。超過は表示して編集継続可。未生成への直接本文登録は対象外。

#### POST /api/v1/posts/{post_id}/confirm（22）
- 入力 `{"final_checks":[true,true,true,true]}`。4項目順序は旧モックver1.2の「作品説明に誤りなし」「AI生成内容確認」「写真と文章の一致」「写真の使用権限」。レビュー済み添付ver1.2を基準とし実機照合はU16。配列長4、真偽値、すべてtrue必須。
- 画像1枚以上、全画像SUCCESS・本人確認、選択SNS全てに非空JA、英語希望時は必要なEN、存在するENは最新JA版と一致しCURRENT、同意有効、画像順/容量、確定したSNS文字数/タグ数・絵文字条件、現在版・本人最終確認を検証。英語任意性・併記条件はU06。失敗は422 CONFIRM_REQUIREMENTS_MISSINGまたは503 LIMIT_CONFIG_REQUIRED、detailsに不足内容。ユーザーの確認操作自体が事実の真偽を自動保証するものではない。
- ここで必要なのはSNS上限・確認条件の検証設定であり、AI利用枠の残量や再生成残回数は条件にしない。AI呼出は0回。
- 成功時はWORKINGの確認状態・confirmed_edit_seq・confirmed_atを更新し、その内容をSAVEDへ原子的コピー（6.2）。SAVEDの版ID・子IDを新規発行し、確認済み状態と対応番号を保存。final_checks個別値は既存DBに専用列なし、全trueの成立結果を確認番号と日時で記録する。個別監査ログが必要なら別途設計変更。200：`{"working":<投稿DTO>,"saved":<投稿DTO>}`、X-Revision-TokenはWORKING、saved.revision_tokenはSAVED用。

#### POST /api/v1/posts/{post_id}/save（A1）
- 入力 `{}`、WORKINGのX-Expected-Revision。入力途中/生成後の明示的な手動保存。現在の構造・画像/所有権等を検証し、未認識・未生成・同意未完了でもDRAFT/REVIEW_REQUIREDの保存を許可。AI処理中は拒否。確認済みWORKINGを保存する場合は確認成立条件を再検証し、条件が失効した状態をCONFIRMEDとして保存しない。
- SAVEDを同一DBトランザクションでコピー更新、旧SAVEDは成功まで保持。AI呼出・AI残枠は不要。確認済みとしてコピーする場合に同意参照が維持不能なら確認済み状態をコピーしない（条件再確認を求める）。200：confirmと同じ形式。認識直後専用の保存APIなし。バックグラウンドの履歴自動保存なし。

### 4.7 履歴・再編集・破棄・本人申告（FR-06/07/08）

#### GET /api/v1/posts（9）
- `?sns=instagram&status=DRAFT&q=角皿&limit=20&offset=0`。本人のSAVEDだけを検索。sns/statusは列挙値、検索語は概要とJA本文。保存日時降順、同時刻はpost_idで安定ソート（旧v0.2の更新日時順はSAVEDの保存日時を用いるよう具体化）。limit既定20、最大100、offset>=0を暫定とする。検索語は安全長制限・パラメータバインド、ログ禁止。
- 200：`{"items":[<SAVED投稿DTO>],"limit":20,"offset":0,"total":1}`。空はitems=[]、total=0。ホームはauth/me、crafts詳細、postsの組合せで取得し、別DBを作らない。

#### GET /api/v1/posts/{post_id}?version=saved（10）
- 4.3に準拠。SAVEDのCONFIRMEDの場合、確認済み画像・本文・タグを表示できる。DRAFT等は編集用履歴表示。実SNSへの投稿・コピー・画像DL・外部リンク・EXPORTEDはU03保留。表示用画像取得はA4。

#### POST /api/v1/posts/{post_id}/resume（A2）
- `{"mode":"keep_working"}` または `{"mode":"restore_saved","discard_confirmed":true}`。既存WORKINGを継続する場合はそのX-Expected-Revision、SAVED復元の場合はSAVEDのX-Expected-Revision。既存WORKINGを置換する場合は追加で `working_revision_token` により照合し、discard_confirmed=true必須（未保存変更の有無を問わず安全側）。WORKINGが存在しない場合はSAVEDをコピーして新規WORKING。存在しない指定版は404。AI処理中は409。
- keep_workingでは既存版と子ID・トークンを維持し、コピーしない。restore_savedの場合だけSAVEDの内容から新しい版IDと子IDでコピー。post_id、再生成枠、元画像資産は維持。版番号・確認・同意参照を6.2に従って整合させる。200 WORKING DTO。既存SAVEDを自動変更しない。失敗は旧WORKINGも維持。

#### DELETE /api/v1/posts/{post_id}/working（A3）
- WORKINGのX-Expected-Revision。利用者の明示的な破棄操作。RESERVED/RUNNINGの間は409とし、取消/結果無効化が確定してから破棄する（投稿全削除12とは別）。UNKNOWNの扱いは6.1の復旧条件。SAVEDありならWORKINGと子を削除し、SAVED・post_id・再生成枠を保持。200 `{"working":null,"saved":<SAVED DTO>}`。SAVEDなしなら投稿全体の削除（4.7のDELETE、6.4）として扱い、200 `{"working":null,"saved":null,"deleted":true}`。新しい投稿を無制限に作って無料枠を迂回できないようD6集計は維持する。離脱時の自動清掃期限はU08/U13。

#### DELETE /api/v1/posts/{post_id}（12）
- 本人の対象投稿。対象版の存在はGET 10の導出値で確認し、必要ならGET 10?version=workingでトークンを取得。SAVEDがあればそのX-Expected-Revision、WORKINGもあれば `X-Working-Revision` に現トークンを指定（SAVEDなしはWORKINGのX-Expected-Revisionのみ）。両版・操作を含む全投稿の削除である旨を画面で確認する。削除競合は412、操作中の停止・清掃に失敗すれば409/500。削除が完了した場合のみ204。DBとファイル処理の順序は6.4。SNS上の投稿は削除しない。

#### POST /api/v1/posts/{post_id}/self-posted（23）
- `{"self_posted":true}` またはfalse。対象SAVEDのX-Expected-Revision、trueはCONFIRMEDのSAVEDのみ。post_self_reportsにpost_id/reported_atを登録（既存行なら日時を維持する暫定案）、falseは行削除。200 SAVED DTO。現在のWORKINGには適用しない。申告更新によりSAVEDのedit_seqを更新する場合は確認番号も同期し、本文が不変なら確認状態を維持する。申告の変更時は常に対象SAVEDの版トークンを更新する。本人申告は投稿全体の記録でありSNS別の実投稿結果ではない。SAVED更新で内容が変わる場合は誤表示防止のため申告を解除する暫定案（U08）。

### 4.8 AI操作の状態取得・取消（追加契約案）

#### GET /api/v1/posts/{post_id}/operations/{operation_id}（A6）
- 所有者・同一post_idを確認。200の操作DTO例：`{"operation_id":"<UUID>","state":"SUCCEEDED","kind":"GENERATE_JA","sns":"instagram","lang":"ja","created_at":"2026-12-09T12:00:00.000Z","finished_at":"2026-12-09T12:00:02.000Z","result_url":"/api/v1/posts/<UUID>?version=working"}`。状態は6.1。AI呼出の内部枠・秘密・原文は返さない。結果URLは現在版への参照であり過去の応答本文の再現ではない。通信断時はまず状態と現版を確認し、同一要求を新しいキーで自動再実行しない。同期APIの応答前にoperation_idが不明な場合、A6で照会できない。現在版を確認し、未到達時に初回送信が起こり得る旨を利用者へ説明して、明示された場合のみ同一キー・同一入力を手動再送する。既存操作があれば409 detailsからID取得。新規キーを自動発行しない。元画像ID失効などで識別できない場合は停止し復旧手順を確認する。読み取り専用のキー検索はU14追加候補であり本版では追加しない。

#### POST /api/v1/posts/{post_id}/operations/{operation_id}/cancel（A7）
- 入力 `{}`、認証・所有権・CSRF・操作ID照合。対象操作の取消なのでX-Expected-Revisionの例外とし、操作の現在状態を原子的に検証する。RESERVED/RUNNINGを取消し、入力参照を再照合して遅延結果を採用しない。未送信確実な予約のみ解放、送信済みの消費は別途決着。取消後は処理中の対象認識をFAILED等へ戻し、旧本文・タグ保持、必要に応じ版番号更新。200 `{"operation":<操作DTO>,"working":<投稿DTO>}`。既に終了した操作は409 OPERATION_NOT_CANCELLABLE（既に取消済みは同状態を返してよい）。取消は上流処理停止や無料枠回復を保証しない。

## 5. 状態遷移・版の整合性

### 5.1 投稿状態（post_versions.post_state）

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> REVIEW_REQUIRED: 初回本文生成成功
    DRAFT --> DRAFT: 入力変更・手動下書き保存
    REVIEW_REQUIRED --> REVIEW_REQUIRED: 編集・再生成・手動保存
    REVIEW_REQUIRED --> CONFIRMED: 全条件確認と明示保存
    CONFIRMED --> REVIEW_REQUIRED: 作業版の内容変更
    REVIEW_REQUIRED --> DRAFT: 作業版の本文が全てなくなる
    CONFIRMED --> DRAFT: 作業版の本文が全てなくなる
```

- EXPORTEDはU03/U08で確定するまでAPI列挙値として使用しない（DDLも3状態のみ）。WORKING/SAVEDは保存役割であり業務状態とは別。
- CONFIRMEDはconfirmed_edit_seq=edit_seqかつconfirmed_atあり。未確認状態は両値NULL。更新で確認解除するときは同一SQL更新で制約を満たす。画像/概要/SNS/同意/認識/本文/タグ/英語希望が変わった作業版は最終確認を解除。SAVEDは明示保存まで変更しない。
- 初回生成成功でREVIEW_REQUIRED。部分成功のSNSだけ保持し、全選択SNSの必要本文が揃うまでCONFIRMED不可。全本文がなくなったWORKINGはDRAFT。AI失敗で旧生成結果が残る場合は元の本文・タグを保持し、確認状態は実際の入力変更と確認条件に従う。

### 5.2 画像認識（image_recognitions）

| DB状態 | API状態 | 遷移条件 |
|---|---|---|
| UNPROCESSED | pending | 画像追加時に認識行作成 |
| PROCESSING | processing | 枠確保後、認識開始 |
| SUCCESS | success | 検証済みJSON採用、本人確認は別操作 |
| FAILED | failed | 失敗・取消・未知結果の復旧（実呼出のUNKNOWNとは区別） |
| INVALID | invalidated | 画像変更等で結果無効（差替は新画像行） |

SUCCESSのみuser_confirmed=1可。全画像本人確認を導出し、投稿テーブルにrecognition_confirmedを保存しない。

### 5.3 英語と最終確認

- JAはtranslation_state=NOT_APPLICABLE、source_ja_revision=NULL。ENはCURRENTまたはNEEDS_REVIEW、source_ja_revision必須。JA本文またはタグ更新でENをNEEDS_REVIEW、英語成功時のみ最新JA版と対応させる暫定案。旧英語があっても不一致なら確認済み保存不可。
- 画像・概要等の変更で既存本文が自動的に作品事実と一致するとは扱わない。最後の成功本文を維持し、確認解除と必要な再認識/英語再確認を強制する。現DBには本文生成時の全入力スナップショットを永続比較する列はないため、再生成を必須とする厳密な鮮度管理が必要ならERD/テーブル定義書を改訂する（U05/U08/U13）。現案は最新画像認識と本人最終確認で運用する。

## 6. 制限・トランザクション・ライフサイクル

### 6.1 AI利用枠・再生成枠（D6/P8）

| 概念 | 物理テーブル | 設計ルール |
|---|---|---|
| 再生成 | regen_counters | post_id×scope_key、上限/使用/予約。現行採用案はIG/FBのみ、JA/EN共通3回。DDLの他値は旧候補として残すが新規枠に使用しない |
| 論理操作 | ai_operations | RECOGNIZE / GENERATE_JA / REGENERATE_JA / GENERATE_EN / REGENERATE_EN。1操作で最大1再生成枠 |
| 実呼出 | ai_calls | IMAGE/JA/EN。call_order。SDKリトライ無効、実呼出ごとに記録 |
| 利用枠 | ai_quota_buckets | quota_scope/model_scope/metric/period_keyで一意。個人キーの実値を含めない |
| 枠割当 | ai_call_quotas | 実呼出と必要な複数枠を関連。予約/消費/解放/不明を管理 |

1. 短い書込トランザクションで所有者、現在版、重複キー、操作中でないこと、入力条件、上書き確認を検証する。処理種別に対応する実モデル（IMAGE=Hydrogen、JA/EN=Flash-Lite）の枠と共有枠を確保して操作RESERVED・実呼出RESERVED・割当RESERVEDを登録する。再生成枠の条件 `used_count+reserved_count+1 <= limit_value`、API枠の条件 `consumed_units+reserved_units+要求量 <= limit_units` を満たす条件付きUPDATE。1件も更新されない枠があれば全体ROLLBACK、Gemini呼出なし。初回は再生成予約なし。予約時に同時要求が超過しないことを検証する。
2. 送信直前に操作RUNNING、call_state=SENT、dispatched_atを永続化。入力の現行性・取消・同意を再確認。ネットワーク通信中はDB書込トランザクションを保持しない。送信済みか不明なら未送信扱いにしない。モデル・契約・プロジェクト単位等、実際の無料枠をU12で設定する。単なるユーザー単位の件数だけで無料を保証しない。
3. 成功応答後に再度短いトランザクションで現在版・対象・操作状態を照合。採用可能なら本文とタグ/認識を一括更新し、操作SUCCEEDED、実呼出SUCCEEDED。採用不可なら内容は更新せず操作CANCELLED等、実呼出の消費は実績として処理する。実呼出が成功しても論理操作の成功とは限らない。
4. 実消費確定：割当ACCOUNTED、reserved_unitsを戻してconsumed_unitsに実消費量を加える。確実な未送信/非消費のみRELEASED。通信断・タイムアウト・クラッシュ等で不明ならUNKNOWNのまま保守的に枠を保持し、安全な期限/照合方針で決着（U12）。実消費が想定を超えた場合は実数を記録し、以後の送信停止。生応答・本文をD6に保存しない。
5. 再生成計数はRESERVED→CONSUMED/RELEASEDを一度だけ実行。失敗時の計数はU05/U06の承認設定に従う。仮案は成功採用のみ消費、送信不明時は決着まで予約保持。初回失敗の手動再試行でも実API消費は別に計上。残回数は予約中も差し引く。
6. 二重実行・再送・再起動で予約/消費を二重計上しない。起動時に中断されたRESERVED/SENT/RUNNINGを確認し、未送信確実なら解放、未知ならUNKNOWN。UNKNOWNの枠は勝手に解放せず運用側で照合。処理中の画像を永久にPROCESSINGにしない。UNKNOWNは上流消費未確定の状態であり、論理結果を採用しないと確定した後にだけ作業版の操作ロックを解除できる暫定案。解除後も利用枠予約を保持し、遅延応答は本文・認識を更新せず消費決着だけ行う。復旧条件が承認されるまでは新規AI送信を停止する。安全に判定できる場合はFAILEDへ復旧し、新規操作は残枠の安全性が確認できる場合のみ許可。自動Gemini再試行なし。

```mermaid
flowchart TD
    A[本人・入力版・同意・重複確認] --> B{全必要枠を予約できるか}
    B -->|不可| X[エラーを返す・送信なし]
    B -->|可| C[操作と呼出の予約を永続化]
    C --> D[送信直前にSENT記録]
    D --> E[Gemini API呼出]
    E --> F{応答と現在版を検証}
    F -->|成功・一致| G[本文タグまたは認識を一括更新]
    F -->|失敗・古い版・取消| H[旧内容を保持]
    F -->|送信結果不明| I[UNKNOWNで枠保持]
    G --> J[消費・予約の決着]
    H --> J
    I --> K[安全な照合・復旧]
```

- operation_stateはRESERVED/RUNNING/SUCCEEDED/FAILED/CANCELLED/UNKNOWN、call_stateはRESERVED/SENT/SUCCEEDED/FAILED/CANCELLED/UNKNOWN、regen_count_stateはNONE/RESERVED/CONSUMED/RELEASED、accounting_stateはRESERVED/ACCOUNTED/RELEASED/UNKNOWN。DDLの列挙値以外を保存しない。
- 旧 `ai_usage` は物理テーブルとして使用しない。API利用枠管理と再生成回数を同一件数で代用しない。プロジェクト単位・モデル別のプロバイダー側制限（RPM/TPM/RPD等、同一プロジェクトのキーを増やしても増枠しない）・課金設定を確認してから実通信を有効化する。無料設定未確定は503 LIMIT_CONFIG_REQUIRED。

### 6.2 保存・再編集（D3/D5）

```mermaid
flowchart LR
    P[posts 共通ID] --> W[WORKING]
    P --> S[SAVED]
    W -->|save / confirm| S
    S -->|resume| W
    W --> I[image_assets 元画像]
    S --> I
    P --> R[regen_counters 共通枠]
```

- 新規作成でWORKINGのみ。SAVEDはsave/confirmの明示操作で作成・更新。役割ごとに最大1件。手動保存は旧SAVEDと関連子データの入替を同一トランザクションで行う。版/子IDを新規発行し参照先を対応付け、元画像は同一投稿内で共有。画像確認・日英本文版番号・同意の範囲を正しくコピーする。版IDが変わる際の同意参照を、同じ内容であればサーバーで安全に再関連付ける案（U09）、不一致なら確認を無効化。古い確認番号を別内容に転用しない。
- 保存失敗はROLLBACKし旧SAVEDを保持する。保存済み画像を編集中の削除で失わない。未保存の作業版の保管は履歴自動保存ではない。保持期限・保存上限はU08/U13。
- 再編集はSAVEDから新WORKINGにコピーするか既存WORKINGを継続。restore_savedだけ版IDを再発行して古い応答を拒否する。keep_workingは既存版・子IDを維持する。元のpost_id、再生成枠、操作記録の必要部分を維持。SAVEDの内容が変わる保存では本人申告を解除する暫定案。SAVEDの情報を工芸マスター更新で書き換えない。

### 6.3 DBとサービスの制約分担

- 物理FK、複合FK、UNIQUE、CHECK、STRICT、外部キー有効化はテーブル定義書に従う。認証・認可、1〜2SNS、画像上限・実形式、全認識成功、同意対象一致、翻訳版整合、最終確認、原子的な保存・予約はサービスで保証する。DB制約だけで認可・暗号化・無料枠を保証しない。
- SQLiteの書込みは短時間に限定し、BEGIN IMMEDIATE等の方式はU13/U14。各接続で外部キーを有効化する。ロック待ちや保存失敗の安全なエラー変換、ファイル処理との整合性を試験する。

### 6.4 削除・ファイル整合性・障害復旧

1. 削除対象の所有者・現在版を検証し、対象への新規AI実行/更新を阻止。実行中操作を取消/結果無効化し、枠を決着する。未知応答の集計は保守的に保持。削除処理と遅延応答の競合をテストする。
2. `ai_operations` のpost_id/counter_idへのRESTRICTを解消。必要最小限の計数情報だけ残し、post_id、counter_id、request_key、input_revision_ref、platform、languageをNULL、regen_count_state=NONEにして切離すか不要行を削除。D6の集計を巻き戻さない。NULL化だけで匿名化を保証しない。保持期間・削除対象はU10/U12/U13。
3. 投稿全削除ではpost_versionsを先に削除し、子関連をCASCADE。image_assetsの参照がゼロであることを確認してファイル削除対象を確定しpostsを削除。画像本体はDBのCASCADEでは消えないため、ファイルのステージング・再実行可能な清掃と孤立ファイル検出を設計する。完了確認できない場合は成功応答を返さない。
4. アカウント削除は新規操作阻止・本人の全セッション失効・本人投稿の削除・users削除。共通工芸品情報、他ユーザー、個人情報を含まない必要な集計は保持。再認証・削除障害復旧方式はU11/U13。削除途中の状態を現DBだけで永続記録する方式は未確定。必要なら設計変更の承認を得てから実装する。失効後の失敗でも安全な再認証/運用復旧を用意する。
5. ファイル操作とDBトランザクションは別資源なので、完全に原子的と断定しない。アップロード失敗時の新規ファイル清掃、削除失敗の追跡、参照中ファイルの保護、再起動時の整合性検査をU13/U14で具体化する。

## 7. エラーコード一覧

| HTTP | code | 場面 |
|---|---|---|
| 400 | BAD_REQUEST | JSON等の構文不正 |
| 401 | UNAUTHORIZED | 未ログイン・期限切れ・失効 |
| 401 | INVALID_CREDENTIALS | ログイン失敗 |
| 403 | CSRF_FAILED | CSRF/Origin検証失敗 |
| 403 | REAUTH_REQUIRED | 削除等の再認証が必要（U11） |
| 404 | NOT_FOUND | 対象なし・他者・指定版なし |
| 409 | PROCESSING_IN_PROGRESS | 同一投稿のAI処理中・競合 |
| 409 | IDEMPOTENCY_KEY_CONFLICT | 同じキーで異なる操作 |
| 409 | WORKING_DISCARD_CONFIRM_REQUIRED | 既存作業版の破棄確認なし |
| 409 | OPERATION_NOT_CANCELLABLE | 確定済み等の操作取消不可 |
| 409 | OPERATION_ALREADY_HANDLED | 同一要求の終端状態を返す（再実行なし） |
| 412 | VERSION_CONFLICT | 版トークン不一致 |
| 413 | REQUEST_TOO_LARGE | HTTPリクエスト自体の上限超過 |
| 422 | VALIDATION_ERROR | 項目・型・範囲・キー等不正 |
| 422 | USERNAME_TAKEN | ユーザー名重複 |
| 422 | CRAFT_NOT_SELECTED | 工芸品未選択 |
| 422 | CONSENT_REQUIRED | 4項目同意不足・対象不一致 |
| 422 | PHOTO_LIMIT_EXCEEDED | 画像の容量・枚数・許容形式超過 |
| 422 | INVALID_IMAGE | 破損・画像実形式不正・画素上限違反 |
| 422 | RECOGNITION_INCOMPLETE | 画像なし・未完了・本人確認不足 |
| 422 | TEXT_NOT_GENERATED | 対応する本文なし |
| 422 | REGENERATION_LIMIT | 再生成上限到達 |
| 422 | OVERWRITE_CONFIRM_REQUIRED | 本文/タグの上書き等の明示確認なし |
| 422 | CONFIRM_REQUIREMENTS_MISSING | 最終確認条件不足 |
| 428 | PRECONDITION_REQUIRED | 必須X-Expected-Revisionなし |
| 429 | QUOTA_EXCEEDED | AI無料枠・安全枠不足 |
| 429 | RATE_LIMITED | 認証等の試行制限 |
| 502 | AI_GENERATION_FAILED | 上流処理失敗・応答形式不正 |
| 503 | AI_SERVICE_UNAVAILABLE | キー未設定/無効・上流障害・タイムアウト |
| 503 | LIMIT_CONFIG_REQUIRED | 必須の制限・無料枠設定未承認/不足 |
| 503 | CRAFT_DATA_UNAVAILABLE | 工芸品の必須確認済みデータ不足 |
| 500 | INTERNAL_ERROR | 保存・ファイル・その他内部異常 |

- エラーdetails例：`{"image_ids":["<UUID>"],"reason":"recognition_failed"}`、`{"scope":"IG","remaining":0}`、`{"operation_id":"<UUID>","state":"RUNNING"}`。同一キー終端再送は409 OPERATION_ALREADY_HANDLEDと状態・再取得URLを返す。入力不備のため冪等行を作成していない要求は修正後に新キーで再実行する。AI結果不明は上流エラーと操作状態UNKNOWNを返す。タイムアウトで枠消費なしとは断定しない。

## 8. 未決定事項（要件定義書U01〜U17との対応）

| ID | 本書の暫定扱い・決定事項 |
|---|---|
| U01 | 登録時1種、変更APIなし。旧データ移行と登録後の変更可否を確定 |
| U02 | READYのみ参照、日英20項目・複数出典・許諾、項目別確認日。代表確認日・glossary等の保存形式・利用者編集/登録方法は未確定 |
| U03 | 表示のみ。コピー/DL/リンク/EXPORTEDは実装しない。採用時はDFD・ERD・DB・APIを同時変更 |
| U04 | 元画像保存、内部補正なしを仮置き。圧縮・EXIF・補正画像の採否 |
| U05 | 3回/投稿×SNSの日英共通枠、初回各言語別・成功採用時計数仮案、失敗/再追加/旧記録保持・正式文字数/タグ数・絵文字条件。承認前実AI停止 ／ AI統合：再生成上限・計数単位は投稿×SNSのJA/EN共通3回（AI設計記録）。初回・失敗・取消・UNKNOWN・最終SNS上限・絵文字・Undo詳細は承認待ち。 |
| U06 | JA先行、ENは任意希望フラグ、翻訳案、JA/EN再生成共通枠候補、併記計測/英語削除/再翻訳条件を確定 ／ AI統合：JA先行・本人確認済みJAから任意EN別生成。直接入力・表示/併記保存・正式英語表記・再確認方法は承認待ち。 |
| U07 | 独立プレビュー・テーマ・トーン・操作ガイド・複製等は未採用。既定のホーム・履歴・表示は既存APIで対応 |
| U08 | WORKING/SAVED、保存済みのみ履歴、本人申告は投稿単位・保存内容変更で解除候補、未保存離脱/保持期限/件数・SNS別確認を確定 |
| U09 | 4項目同意、対象識別・再同意・説明文/規約/年齢/権利の条件を確定 |
| U10 | 工芸情報の認証付き暗号化・鍵管理、APIキーの保管、ログ禁止項目・D6の個人紐付け消去と保持期間 |
| U11 | Argon2id、サーバー側セッション、CSRF方式、PW/ユーザー名規則、期限/試行制限/削除再認証は承認前 |
| U12 | MB換算、最大画素/リクエスト長、画像保存/削除、認識JSON、Geminiモデル・SDK・全枠指標・UNKNOWN決着、タイムアウト ／ AI統合：画像認識 gemini-4-hydrogen（チーム決定）、日英生成 gemini-3.5-flash-lite（維持）、比較 gemini-3.8-flash（PoC候補）。各プロジェクトの実枠・SDK版・品質・時間・画像安全上限・UNKNOWNはPoC/承認待ち。 |
| U13 | SQLite/SQLAlchemy/Alembic/23テーブルの承認、入力長/保存上限、作業版寿命、障害復旧・ファイル清掃、必要な追加列の採否 |
| U14 | API全契約、X-Revision-Token/X-Expected-Revision、冪等キー、追加7 API、エラー、DTO、技術版、OpenAPI・結合試験の承認 |
| U15 | nihongo/humanizerの権利・配布元・適用ルール、生成品質確認。追加の推敲AI呼出はなし ／ AI統合：nihongo/humanizer liteを言語別固定指示に毎回含める。権利・配布元・品質検証は承認待ち。 |
| U16 | レビュー済みモックver1.2との照合、実機接続、GitHub Pages公開分離、最終確認4項目のUI確認 |
| U17 | 担当・承認者・スケジュール・完成条件、運用権限をチームで確定 |

## 9. GitHub Pages模擬版

- 実APIへの通信・フォールバックなし。実Cookie・認証・Geminiキー・DB・実写真・個人情報を配布しない。APIと同等のDTO・状態遷移を合成データのMockServiceで再現できるようにする。実際の無料枠や本人認証の保証とは区別する。
- 模擬版の保存方法はU16。実動作版のAPIのURLや秘密を必要としない構成を採用する。ローカル実動作版のPC/スマホ接続方法・許可オリジンは別途環境構築・セキュリティ設計で決定。

## 10. トレーサビリティ（要件・DFD・ERD・テーブル）

| FR | DFD/主要フロー | API ID | ER ID |
|---|---|---|---|
| FR-01 | P3 / DF-025〜033 | 8,11,13〜15,A4 | 09〜15（認識行の初期化含む） |
| FR-02 | P4/P8 / DF-034〜047,093〜098 | 16〜18,A6,A7 | 09,10,12〜15,20〜23 |
| FR-03 | P2/P5/P8 / DF-022〜024,048〜059,093〜098 | 19,A6,A7 | 01〜05,09〜11,13〜17,19〜23 |
| FR-04 | P5/P6/P8 / DF-055〜059,060〜065,093〜098 | 20,21,A6,A7 | 03,09〜11,13〜17,19〜23 |
| FR-05 | P6 / DF-060〜074 | 21,22,A4 | 10〜17 |
| FR-06 | P6/P7 / DF-070〜092 | 8〜12,22,23,A1〜A4 | 09〜19,20〜23（削除/回数） |
| FR-07 | P7 / DF-080〜084 | 10,23,A4 | 09〜18（SAVED） |
| FR-08 | P1/P7 / DF-001〜014,085〜092 | 1〜5 | 01,07,08,09〜21,23（削除/切離し） |
| FR-09 | P2/P5 / DF-015〜024,053 | 6,7,A5,19,20 | 01〜06 |
| NFR | P1〜P8 / D1〜D6 | 全体、0 | 全体 |

表は主要な参照・更新対象であり全SQLの列挙ではない。DF-015〜017の初期工芸情報登録は人手によるサーバー側データ投入の暫定案として対応し、公開管理APIは追加しない。

## 11. API受入・結合テスト計画（未実施）

| ID | 検証ケース | 期待結果 |
|---|---|---|
| API-T01 | 工芸未選択・重複名・PW不一致 | 422、登録なし |
| API-T02 | 正常登録・ログイン・ログアウト・期限切れ | 正しい工芸、Cookie/失効、401 |
| API-T03 | 他ユーザーの投稿・画像・操作ID | 404、漏洩/変更なし |
| API-T04 | CSRF/未許可Origin | 403、書込みなし |
| API-T05 | 新規投稿直後、保存前の履歴一覧 | WORKINGのみ、履歴に出ない |
| API-T06 | 入力途中の手動save | SAVEDのDRAFTを作成 |
| API-T07 | 保存後に画像/本文変更して離脱 | 旧SAVEDは不変 |
| API-T08 | resumeで未保存作業の上書き確認なし | 409、作業保持 |
| API-T09 | 破棄/再編集 | 同じpost_id、回数維持、画像ID再取得 |
| API-T10 | 11枚・容量超過・投稿先変更 | 422、既存画像/投稿先保持 |
| API-T11 | 破損画像・偽MIME・不正ファイル名 | 拒否、安全な保存参照 |
| API-T12 | 複数画像順序変更・他者画像混入 | 正常順序/不正拒否、確認解除 |
| API-T13 | 3枚中1枚未認識/失敗 | 生成・英語処理拒否、API呼出0 |
| API-T14 | 認識成功/修正/リセット | AI値保持、差分適用、本人確認解除 |
| API-T15 | 画像ゼロの認識確認・本人未確認生成 | 422、API呼出0 |
| API-T16 | 同意不足・送信対象変更 | 422、API呼出0 |
| API-T17 | 初回JA生成・両SNS | SNS別本文とタグ、初回は再生成計数なし |
| API-T18 | JA再生成成功/失敗/取消 | 本文タグ一体更新または旧内容保持 |
| API-T19 | JA変更後の英語・英語再生成 | NEEDS_REVIEW、最新JA対応、タグ同時更新 |
| API-T20 | 上限・未設定・無料枠不足 | 422/503/429、API呼出0 |
| API-T21 | 同時要求・同じ冪等キー再送 | 1操作/1予約、二重送信なし |
| API-T22 | 同じキー・異なるSNS/画像/版 | 409、追加送信なし |
| API-T23 | 古いX-Expected-Revision・遅延AI応答 | 412/結果不採用、現内容保持 |
| API-T24 | 送信後タイムアウト/再起動 | UNKNOWN保持、過少計数・自動再送なし |
| API-T25 | 確認不足・SNS上限超過・英語不一致 | 422、CONFIRMEDにならない |
| API-T26 | 正常confirm→履歴→編集 | 保存済み確定、作業編集で確認解除、旧SAVED維持 |
| API-T27 | 保存トランザクション失敗 | 旧SAVEDおよび元画像保持 |
| API-T28 | 参照中画像の削除・履歴画像取得 | 旧SAVEDの参照を保持、他者不可 |
| API-T29 | 本人申告/解除・保存内容変更 | SNS成功とは区別、暫定解除規則に従う |
| API-T30 | 投稿/アカウント削除・遅延結果 | 本人データ削除、他者と共通データ保持、消費集計維持 |
| API-T31 | 工芸日英・複数出典・許諾不備 | 確認済み20項目表示、未確認画像/必須不備は拒否 |
| API-T32 | 工芸情報の更新・暗号化・ログ | 旧投稿保持、平文/秘密の保存・ログ露出禁止（U10） |
| API-T33 | 画像実体削除失敗・アップロード失敗 | 完了誤表示なし、孤立ファイル清掃/復旧 |
| API-T34 | 模擬版の実通信検査 | 実認証・DB・Gemini通信0、秘密なし |

pytestでサービス/DB制約/HTTPの試験、Geminiはまずスタブで異常系を再現し、実API試験は承認済み無料枠内で最小限に行う。U01〜U17の決定後に期待値を更新。上記は試験計画であって実行結果ではない。

## 12. 改訂履歴・整合性レビュー

| 旧v0.2の課題 | v0.3の変更 | 根拠 |
|---|---|---|
| 9テーブルを物理前提として記載 | 23テーブルとDTOを区別 | ER-01〜23、物理設計1章 |
| craft_idのコード/UUID混在 | 外部コード→内部UUID変換 | ER-01/07/09 |
| 画像IDとファイルIDが同一扱い | post_image_idとasset_idを分離、認可付き取得 | ER-12〜14 |
| POST postsを手動保存と混同 | WORKING作成、save/confirmでSAVED更新 | D3/D5、ER-09/10、定義書5.1 |
| 再編集/破棄APIなし | resume/working追加 | P7.3、DF-085〜092 |
| 認識確認をpostsに保存 | 画像単位の認識行から導出、JSONを統一 | ER-14、定義書4.1 |
| 同意フラグだけ | 版ごとの対象照合/確認日時 | ER-15、U09 |
| 本文confirmed独立列 | 版の確認番号から導出 | ER-10/16、U08 |
| 英語の再生成条件不足 | 全認識・本人確認・JA参照・タグ同時更新・枠管理 | P5、ER-16〜23 |
| 旧ai_usage集計 | 5テーブルで操作・実呼出・枠/予約を分離 | D6、ER-19〜23、定義書5.2 |
| 二重実行のみ | 版照合・冪等キー・遅延応答拒否、状態取得・取消 | ER-20/21、U14 |
| 工芸品出典単数 | 項目別複数出典・許諾画像 | ER-02〜06 |
| 最終確認・文字数判定未定義 | 承認済み制限で再検証、未設定は確定不可 | FR-03〜05、U05/U06 |
| EXPORTEDを物理状態候補として使用 | 3状態のみ、EXPORTEDは保留 | ER-10のCHECK、U03/U08 |
| 画像/アカウント削除簡略 | RESTRICT解消・参照保護・計数維持・復旧 | 定義書5.3、物理FK一覧 |

### 12.1 承認・検証範囲

- 本書は旧API設計書の基本構成1〜9章と24エンドポイントを継承し、追加契約と追跡表・試験計画を追加した改訂案。23テーブルを維持し、144→146カラムに改訂。API用の派生値はDB列として追加しない。
- X-Expected-Revision、CSRFヘッダー、冪等キー、SAVED既定取得、7追加API、英語希望・共通再生成枠・本人申告解除・公開工芸品READY条件・保存時の安全側の制限は設計提案。チームレビューで採否を確定する。
- 未決定事項が確定した場合はFR/DFD/ERD/物理定義/APIを同一変更セットで更新する。特に厳密な生成入力鮮度、作成APIの永続冪等性、個別最終確認ログ、削除復旧状態の永続管理、工芸品ユーザー編集は現在のDBだけで要件を保証できない場合がある。必要な追加属性/テーブルは別途承認する。
- 静的照合：旧24メソッド/パスの全維持・追加7件、DDLの23物理テーブル名との集合一致、FR-01〜09/U01〜17の全ID、5個のJSONコードブロックの構文を確認。
- 実装・実API接続・OpenAPI生成・並行動作試験・暗号化/CSRF検証・Mermaid実描画・完成モックver2.0の実物照合は未実施。旧資料を上書きしない。

## 参照資料

- 要件定義書ver3.3.md：5章FR-01〜09、6章、9章、10.1/10.2、11章、12章、13章。
- データフロー図_v0.4.md：D1〜D6、P1〜P8、DF-001〜098、レベル2図。
- E-R図_v0.4.md：ER-01〜23、版管理・認識・AI利用枠・削除規則。
- テーブル設計図_v0.4.md：23テーブル、27外部キー、保存境界。
- テーブル定義書_v0.4.md：2章DDL、3章工芸情報、4章制約/JSON、5章ライフサイクル、8章未決定事項。
- API設計書.md：旧v0.2の1〜9章。匠つむぎモックver1.2.htm：最終確認4項目の参考（完成版ver2.0ではない）。

## 横断レビューで追加した受入確認（未実施）

| ID | 条件 | 期待結果 |
|---|---|---|
| XR-T01 | 登録/ログイン、AI3経路、認証列追加 | 登録/ログイン呼出0、認証値が送信・ログに含まれない |
| XR-T02 | DRAFT0枚、対象画像1枚を未認識状態から認識 | 下書き保存可、認識可、全画像確認前のJA/EN生成拒否 |
| XR-T03 | 同意失効後にS10確定操作 | 同画面で不足理由、S09/S05で再同意後に保存可能、Gemini再送0 |
| XR-T04 | WORKING継続とSAVED復元 | keep_workingのID不変、restore_savedで新ID、両版照合、旧SAVED保護 |
| XR-T05 | 操作ID不明・通信断（要求到達/未到達） | 自動送信0、既存キーは重複なし、手動再送の初回送信可能性を表示 |
| XR-T06 | AI無料枠0・再生成枠0で生成済み内容を確定 | AI呼出0で条件を満たせば保存成功、文字数等の設定不足は拒否 |
| XR-T07 | UNKNOWN後に取消/復旧/削除と遅延応答が競合 | 古い内容を復元しない、消費の決着のみ、未確定枠は勝手に解放しない |
| XR-T08 | 既存WORKING/SAVEDの両方がある削除 | 両トークン照合、競合拒否、SAVEDなしの破棄・ファイル参照を確認 |
| XR-T09 | 同じ値のPATCH・認識確認、確認済み版の状態のみ変更 | 実質無変更の版を変えない。確認番号のCHECKを破らない |
| XR-T10 | タグ#付きAPI↔物理DB変換 | API先頭#1個、DB先頭#なし、空/二重#拒否、本文タグ一括更新 |
| XR-T11 | モックのビルドと公開資産検査 | デザイン継承、実キー/実API/実DB/認証なし、外部素材の許諾確認 |
| XR-T12 | 保存済みJA/EN表示モード・未生成EN | 実装する前にU06/U13で承認。選択した出力の上限を検証、未承認モードを確定済みにしない |

## 横断レビュー改訂記録（2026-12-14）

- 原本は変更していない。本改訂版の変更・残課題・実行した静的検証は `基本設計整合性確認書_v0.1.md` を参照。
- U01〜U17の正式承認、実装・実API・ブラウザ実機・セキュリティ試験は未実施。従来のテスト結果と今回の再検証を区別する。

## 2026-12-16 AI設計統合 — 現版の適用事項

API8/11/10/A1/A2/22：ai_instructionを版DTOに追加しコピー/復元対象とする。nullは未入力、PATCH省略は維持。API19は追加指示を可変データとして送る。API20のja_confirmed/source_ja_revisionは版照合・本人確認入力であってAI送信項目ではない。API16は既存5キーのまま。全APIパス・メソッドは31件維持。

詳細・承認状態・受入条件は `AI設計統合契約_v0.2.md`。この追補と上記改訂箇所は旧版の同一AI項目に関する候補記述より優先する。非AI項目・旧履歴は変更しない。


**追加の根拠参照契約（2026-12-16）**：JA生成成功時、ER-16 `craft_item_refs_json` に選択した工芸項目ID・JA内容ダイジェストの順序付き配列を本文・タグと原子的に保存する案。ENはその同じ項目の承認済み英語版のみ参照し、JA根拠が変化・欠損・未確認なら停止。ID・ダイジェストはAIへ送らない。手動JA編集では参照を保持し、版コピー・復元は参照も複製する。採用時のUndoは参照も復元する。詳細はAI設計統合契約_v0.2.md。

## 2026-12-16 Hydrogen画像認識の反映（現版優先）

画像認識は Gemini 4 Hydrogen (`gemini-4-hydrogen`)、日本語・英語の生成・再生成は Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)。画像認識のモデル選定は2026-12-16のチーム決定（ユーザー共有）。文章生成モデルは前版を維持。

`GEMINI_RECOGNITION_MODEL=gemini-4-hydrogen` と `GEMINI_GENERATION_MODEL=gemini-3.5-flash-lite` をサーバー側で分離する設計案。旧単一 `GEMINI_MODEL` は現行設定に使わない。M7が処理種別 IMAGE/JA/EN からモデルを選ぶ。クライアントによるモデル指定、自動切替・有料移行・別キーへの逃避は禁止。比較実験は明示的な検証設定でのみ実施する。 API16のみIMAGE→Hydrogen。API19/20はJA/EN→Flash-Lite。API16の入力{}・レスポンス・既存エラーコードは変更しない。モデルはリクエストから受け取らない。D6/M6は実プロジェクトとモデル別の枠を予約し、共有枠がある場合も同時に予約する。ER-21 `call_kind` とER-23経由のER-22 `model_scope` により処理と枠の対応を保持。モデル別のアプリ安全枠（少なくともRPD）を実モデルIDで必ず用意し、共有枠は別の識別子で保持する。予約時にモデル・プロジェクトを固定し、送信直前に一致を検証。不一致・設定不足は送信せず既存契約で予約を精算する。失敗・UNKNOWNは既存の保守的計数を維持。画像認識は再生成3回枠を消費しない。

詳細・検証計画は `AI設計統合契約_v0.2.md` と `gemini-prompt-design.md` v0.12を参照。チーム決定済みのモデル選定以外の新規設定・実測値・従来未決事項は承認・PoC前。過去の行番号・検証記録は旧版時点の記録であり現版の検証結果ではない。
