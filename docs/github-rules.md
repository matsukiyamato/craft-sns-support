# GitHub運用ルール — 匠つむぎ

| 項目 | 内容 |
| --- | --- |
| 版 | v1.2（2026-12-08・チーム合意用） |
| 対象 | 中部地方の伝統工芸 発信支援Webアプリ |
| 開発体制 | 3人・全員Codex使用 |
| 適用範囲 | Issue・ブランチ・コミット・push・Pull Request・レビュー・マージ |
| 参照元 | リポジトリルートの `AGENTS.md` |

本書はGitHub共同作業のルールであり、技術スタック、コーディング規約、アプリの機能仕様は定めない。v1.1の「PR作成は人間のみ」という旧方針を改訂し、AIによる実際のPR作成まで許可する。旧文書・下位のAGENTS.mdに矛盾する記述がある場合は人間が整合させる。

## 1. 最重要ルール

1. 原則として1 Issue・1作業ブランチ・1 Pull Request（PR）とする。
2. 常設ブランチは `main` のみとし、変更はPRを経由する。
3. AI（Codex）は担当者の明示的な依頼に従って、Issue起票、ブランチ作成、コミット、コミットメッセージ作成、作業ブランチへのpush、PR作成・実行まで行ってよい。
4. **すべてのPRでチームリーダーの人間による承認を必要とする。** リーダーがPR作成者本人の場合は第7章の手続きに従う。
5. **マージは人間がGitHubのWeb画面で手動実行する。AIによる実行・予約・代理操作は禁止する。**
6. `main` への直接コミット・push・直接マージは禁止する。管理者もルールを迂回しない。
7. AIは依頼範囲を超えて操作せず、他者の変更や秘密情報を保護する。

## 2. AI・人間の操作範囲

| 操作 | Codex | 人間 |
| --- | --- | --- |
| Issueの起票・本文編集・担当設定 | 許可 | 許可 |
| 作業ブランチの作成・切替 | 許可 | 許可 |
| 差分確認・ステージング | 許可 | 許可 |
| コミットメッセージの作成・コミット実行 | 許可 | 許可 |
| 作業ブランチへのpush | 担当者が対象と差分を確認し許可した場合のみ | 許可 |
| PRのタイトル・本文作成 | 許可 | 許可 |
| GitHub上でのPR作成・編集・レビュー依頼 | 許可 | 許可 |
| Draft PR作成・Ready for reviewへの変更 | 許可 | 許可 |
| レビュー補助・修正 | 許可 | 許可 |
| 正式なApprove / Request changes | 禁止 | 手動のみ |
| PRのマージ | 禁止 | 承認条件充足後、手動のみ |
| 自動マージの設定・マージキューへの登録 | 禁止 | 禁止 |
| mainへの直接コミット・push・直接マージ | 禁止 | 禁止 |
| 強制push・無断の履歴変更 | 禁止 | 通常運用では禁止 |
| リポジトリ設定・権限変更 | 禁止 | 管理者のみ、チーム合意後 |

「許可」は自律的に毎回操作してよいという意味ではない。担当者の明示した範囲内で実行する。Issue・コミット・PRまで一括で依頼してよいが、push前には対象リポジトリ・ブランチ・差分を本人が確認し、実行を許可する。レビュー・マージはこの一括依頼に含めない。

## 3. ブランチ命名規則

### 3.1 構成

GitHub Flowを採用する。`main` はレビュー済みの共有ブランチであり、個人用常設ブランチや `develop` は設けない。作業ブランチは最新の `origin/main` から作成し、PRのbaseを `main` にする。

### 3.2 命名

形式：`<type>/<Issue番号>-<英小文字の作業名>`

| type | 用途 | 例 |
| --- | --- | --- |
| feature | 新機能 | `feature/12-image-upload` |
| fix | 不具合修正 | `fix/24-image-preview` |
| docs | 資料・設計書 | `docs/28-github-rules` |
| refactor | 内部整理 | `refactor/30-post-service` |
| test | テスト | `test/32-caption-generation` |
| chore | 設定・管理 | `chore/33-env-example` |
| hotfix | 緊急修正 | `hotfix/35-export-failure` |

- Issue番号は実際に発行された番号を使用し、`#` は付けない。
- 作業名には半角英小文字、数字、ハイフンのみ使用する。
- 禁止例：`feature/test`、`feature/12-画像登録`、`feature/12_ImageUpload`、`member-a`。
- 別のIssueの変更を混ぜない。マージ済みブランチは再利用しない。
- コンフリクトや共有ブランチの更新が必要な場合、AIは状況を報告する。マージ・共有履歴の変更は人間が行う。

## 4. Issue運用

### 4.1 起票ルール

- 新機能、不具合、設計書、設定変更等をIssueとして管理する。
- 起票前に既存Issueを検索し、重複を避ける。作業担当者1名を明記する。
- AIによる本文作成だけでなく `gh issue create` や利用可能なGitHub連携による実際の起票・編集を許可する。
- 未合意の機能や仕様をAIが独断で確定しない。担当者・作業範囲の変更は関係者の合意を得る。
- Issueの削除・手動クローズは人間が行う。PRマージによる自動クローズは可。

タイトル：`[種別] 具体的な作業内容`（日本語を基本とする）

例：`[Feature] 工芸品写真を登録できるようにする`

### 4.2 ラベル

| 種別ラベル | 用途 |
| --- | --- |
| `type: feature` | 新機能 |
| `type: bug` | 不具合 |
| `type: docs` | 文書 |
| `type: refactor` | 内部整理 |
| `type: test` | テスト |
| `type: chore` | 設定・管理 |
| `priority: high` / `priority: medium` / `priority: low` | 優先度 |
| `blocked` / `needs-discussion` | 作業停止・要検討 |

既存ラベルがない場合は管理者に報告し、チームで統一する。進捗はBacklog、Todo、In Progress、In Review、Doneを必要に応じてGitHub Projectsまたはラベルのどちらか一方で管理する。DoneはPRマージと完了条件の充足後とする。

### 4.3 Issue本文テンプレート

```markdown
## 背景・目的

## 対応範囲
- [ ]

## 完了条件
- [ ]

## 対象外

## 関連Issue・依存関係

## 担当者
```

不具合の場合は再現手順、実際の結果、期待する結果、発生環境も記載する。

## 5. コミット運用

### 5.1 命名規則

形式：`<type>: <変更内容> (#<Issue番号>)`

| type | 例 |
| --- | --- |
| feat | `feat: 工芸品画像の登録を追加 (#12)` |
| fix | `fix: 画像プレビューの表示を修正 (#24)` |
| docs | `docs: GitHub運用ルールを更新 (#28)` |
| refactor | `refactor: 投稿文生成処理を分離 (#30)` |
| test | `test: 投稿文生成のテストを追加 (#32)` |
| chore | `chore: 環境変数のサンプルを追加 (#33)` |
| revert | `revert: 投稿文生成の変更を取り消す (#36)` |

Conventional Commitsを参考にしたチーム独自形式である。日本語を基本とし、`update` や `修正` だけのメッセージは使用しない。

### 5.2 実行条件

- AIによる `git add`、`git commit` の実行を許可する。
- コミット前に `git status`、`git diff`、`git diff --cached` で対象と差分を確認する。
- 意図したファイルだけをステージングする。無確認の `git add .` を禁止する。
- 秘密情報、他メンバーの変更、無関係な生成ファイルを含めない。
- pushは担当者が対象・差分を確認し明示的に許可した場合に、担当作業ブランチだけに行う。強制pushは禁止する。

## 6. Pull Request（PR）運用

### 6.1 作成ルール

- AIによるPRの実際の作成・編集・レビュー依頼を許可する。`gh pr create`、認可されたGitHub API・連携等を使用してよい。
- baseは `main`、headは担当Issueの作業ブランチとする。
- タイトルはコミットメッセージと同形式とする。
- 完了するIssueは本文の `Closes #番号` で関連付ける。未完了のIssueは通常の参照 `#番号` とする。
- 作業途中はDraft PR、レビュー可能になったらReady for reviewとする。
- チームリーダーをReviewerに指定する。リーダー本人のPRでは別のメンバーにレビューを依頼する。
- AIは未実施のテストを成功と記載しない。未確認事項は理由とともに記載する。
- PR作成後は番号・URL・headコミットSHA・変更概要・確認結果を報告し、リーダー承認待ちとして終了する。マージはしない。

### 6.2 PR本文テンプレート

```markdown
## 関連Issue
Closes #番号

## 変更概要

## 変更対象・影響範囲

## テスト・確認結果
- 実施した確認：
- 結果：
- 未実施・未確認事項：

## Codex利用範囲

## セルフチェック
- [ ] Issueの対応範囲・完了条件に沿っている
- [ ] 担当者が変更差分を確認した
- [ ] 無関係な変更・秘密情報を含んでいない
- [ ] テスト結果・未確認事項を記載した

## レビュー依頼
- リーダー：
- その他の確認者（必要時）：
- 確認してほしい点：
```

セルフチェックは実際に確認した項目だけにチェックを付ける。AIによる確認と担当者本人による確認を区別する。

## 7. リーダー承認・手動マージ

### 7.1 通常のPR

- PR作成者ではないチームリーダーがGitHubのFiles changed、Issueの完了条件、テスト結果、秘密情報、影響範囲を確認する。
- 問題がなければリーダー本人がGitHubのReviewでApproveする。修正が必要なら人間がRequest changesを行う。
- AIによるレビュー結果・コメント、口頭だけの承認、レビュー依頼の送信は正式な承認として扱わない。
- 高リスクの変更（認証、秘密情報管理、SNS投稿権限、共有設定、運用ルール変更）は従来案を維持し、作成者以外の2人による承認を必要とする。
- 承認後にコミットが追加・変更された場合は再承認を必要とする。

### 7.2 リーダー本人がPR作成者の場合（運用上の例外案）

GitHubではPR作成者が自分のPRをApproveすることはできない。次の手続きを採用する案とし、運用開始前にチームで合意する。

1. リーダー本人が最終差分を確認し、PRコメントに対象head SHAと統合許可を明記する（正式なApproveとは区別）。
2. 他のメンバー1名以上が正式なApproveを行う。高リスク変更では残り2名ともApproveする。
3. 承認した他のメンバーがWeb画面で手動マージする。

リーダー不在時の代理承認者は事前にチームで合意してPRに記録する。代理が未決定なら承認待ちのままにする。AIを代理にしない。例外案が未合意の場合、リーダー本人のPRはマージしない。

### 7.3 マージ条件

- [ ] baseが `main` で、対象Issueと関連付いている。
- [ ] Draft PRではない。
- [ ] 最新の差分に対して第7.1章または第7.2章の承認が記録されている。
- [ ] 必要なテスト・確認を実施し、設定済みの必須チェックが成功している。
- [ ] 未解決のレビュー指摘・コンフリクト・秘密情報の混入がない。

すべて満たしたとき、通常はリーダー本人がGitHub Web画面の **Squash and merge** を手動実行する。リーダー本人のPRは第7.2章に従う。PR作成者自身のマージは禁止する。

AIによるマージ、自動マージ、マージキューへの登録、ローカルGitでのマージ、API・MCP・CLI・スクリプト・GitHub Actions・ブラウザ操作による代理マージは禁止する。承認済みでもAIは実行しない。

マージ後は人間がIssueの終了、作業ブランチの削除、進捗更新を確認する。GitHubのマージ後自動ブランチ削除は利用してよい。未マージのブランチをAIが削除しない。

## 8. 標準作業フロー（Windows / PowerShell）

以下は例である。リポジトリに移動し、GitHub CLIを使用する場合は `git --version`、`gh --version`、`gh auth status` で環境と認証を確認する。認証の設定は人間が行い、トークンを表示・共有しない。

```mermaid
flowchart TD
  A[AGENTS.mdと運用ルールを読む] --> B[Issue起票・担当決定 AI可]
  B --> C[作業ブランチ作成 AI可]
  C --> D[作業・差分確認・コミット AI可]
  D --> E[担当者が差分とpush先を確認し許可]
  E --> F[作業ブランチへpush AI可]
  F --> G[PR作成・レビュー依頼 AI可]
  G --> H{人間のリーダー承認}
  H -->|修正依頼| D
  H -->|承認・条件充足| I[人間がWeb画面で手動マージ]
  I --> J[Issue完了・ブランチ削除確認]
```

1. `git status` と `git remote -v` を確認し、未コミット変更を保護する。
2. Issueを起票する。下の番号12は実際に発行された番号へ置き換える。

```powershell
gh issue create --title "[Feature] 画像登録機能を追加" --body-file "issue-body.md" --assignee "@me"
git fetch origin
git switch -c feature/12-image-upload origin/main
```

3. 作業・差分確認後、対象ファイルのみステージングしてコミットする。下記は例なので実在する対象パスに置き換える。

```powershell
git status --short
git diff
git add -- "path/to/changed-file"
git diff --cached
git commit -m "feat: 工芸品画像の登録を追加 (#12)"
```

4. 担当者本人が差分とpush先を確認・許可した後、pushとPR作成を行う。本文ファイルは一時ファイル等として作成し、不用意にGit管理に含めない。`LEADER_LOGIN` は実際のGitHubユーザー名に置き換える。

```powershell
git push -u origin feature/12-image-upload
gh pr create --base main --head feature/12-image-upload --title "feat: 工芸品画像の登録を追加 (#12)" --body-file "pr-body.md" --reviewer LEADER_LOGIN
```

5. AIはPR番号・URLを報告して停止する。リーダー自身のPRではreviewerを別メンバーに変更する。人間がブラウザ上でレビュー・承認・マージする。AIにマージ用コマンドを実行させない。

## 9. APIキー・秘密情報管理

- APIキーはメンバー各自で取得し、ローカル環境変数またはGit管理外の `.env` 等で管理する。共用・無断共有しない。
- `.env.example` には変数名と空欄またはダミー値だけを記載する。
- APIキー、トークン、パスワードをコード・Issue・PR・コメント・ログ・コミットメッセージに記載しない。
- `.gitignore` に `.env`、`.env.*` を含め、必要に応じて `!.env.example` でサンプルを許可する。既に追跡されている秘密情報はignoreだけでは消えない。
- 秘密情報漏えい時は提供元で直ちに失効・再発行し、管理者に報告する。履歴修正は人間が別途合意し実施する。

## 10. GitHub側の設定（管理者が手動設定）

`Settings → Rules / Rulesets` または `Settings → Branches` で `main` に以下の保護を設定することを推奨する。項目名と利用可否は契約プラン・所有形態で異なる。

| 設定 | 推奨値 |
| --- | --- |
| Require a pull request before merging | 有効 |
| Required approvals | 1（高リスク2人は手動ルール） |
| Dismiss stale approvals when new commits are pushed | 有効 |
| Require conversation resolution | 有効 |
| Require status checks to pass | CI導入後に対象を指定 |
| Allow force pushes / deletions | 無効（main） |
| 管理者の保護迂回 / Bypass | 原則なし |
| Allow squash merging | 有効 |
| Allow merge commits / Allow rebase merging | 無効 |
| Allow auto-merge | 無効 |
| Merge queue | 利用しない |
| Automatically delete head branches | 有効（マージ後） |

- GitHubの通常の必要承認数だけでは「リーダー本人の承認」を保証しない。利用可能ならCODEOWNERS等を検討するが、リーダー本人のPRや代理承認が阻害されないか検証してから設定する。
- Codexが人間と同じ認証を利用する場合、GitHubだけではAIと人間による操作を必ず識別できるわけではない。AGENTS.mdは行動指示であって技術的な権限制御ではない。マージ権限を持つ認証情報の利用範囲も管理する。
- GitHub Freeの非公開リポジトリではブランチ保護が利用できない。公開リポジトリではFreeでも利用可能。非公開での保護には所有形態に対応するPro・Team等が必要。チーム合意なしに公開範囲を変更しない。

## 11. 導入前に決定する事項

- [ ] チームリーダーとGitHubユーザー名
- [ ] リポジトリ管理者
- [ ] リーダー本人のPRの例外手続き・不在時の代理承認者
- [ ] 高リスクPRの2名承認ルール・Squash and merge方式の合意
- [ ] リポジトリの公開範囲・ブランチ保護の設定可否
- [ ] 旧AGENTS.md・下位AGENTS.md・旧運用資料との矛盾の解消
- [ ] 3人のCodexで読み込み確認（変更なしの確認依頼）

## 12. 公式参考資料

確認日：2026-12-08。設定・コマンドの実環境での動作は未検証。

- OpenAI AGENTS.md: https://developers.openai.com/codex/guides/agents-md
- GitHub protected branches: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- GitHub PR reviews: https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/reviewing-proposed-changes-in-a-pull-request
- GitHub PR merge: https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-a-pull-request
- GitHub CLI issue create: https://cli.github.com/manual/gh_issue_create
- GitHub CLI pr create: https://cli.github.com/manual/gh_pr_create
