# humanizer 簡易版（英語生成用）

- 位置づけ：Gemini の英語生成プロンプトに含める文体ルール（要点版）
- 出典：英語推敲スキル humanizer の SKILL.md から、SNS 投稿文の英語生成に関係する部分だけを抽出・再構成したもの。スキル全文ではない
- 使い方：英語生成の呼び出しごとに、英語プロンプトへ含める。日本語生成には含めない

## ルール本文（プロンプトに含める文面）

```text
Style rules (avoid patterns that make English sound AI-written):
- Do not use overused AI words: delve, tapestry, vibrant, testament, showcase, pivotal, crucial, intricate, meticulous, enduring, landscape (in the abstract sense), underscore, highlight as a verb, moreover, furthermore
- Do not use the "not just X, but Y" or "it's not X, it's Y" construction
- Do not use em dashes. Use periods or commas instead
- Do not force lists of three for rhythm, and do not stack qualifiers (very, truly, really)
- Do not inflate significance: avoid phrases like "stands as a testament to", "plays a crucial role", "nestled in the heart of", "a rich heritage", "timeless beauty"
- Do not end sentences with shallow -ing phrases that add fake depth (symbolizing..., reflecting..., showcasing...)
- Avoid sales language and superlatives without evidence (exquisite, breathtaking, must-have, one-of-a-kind)
- Write in plain, concrete English: short sentences, everyday words, the way the workshop owner would actually post
```
