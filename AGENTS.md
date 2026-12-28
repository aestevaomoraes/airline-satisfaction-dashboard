# AGENTS.md

Fonte única da verdade deste projeto.

## Objetivo

Dashboard executivo interativo do desafio Kaggle Playground Series S6E10
(Predicting Airline Satisfaction):

- Responsivo (desktop e mobile).
- Botão manual de tema claro/escuro.
- Camada de análise executiva: "Leitura do recorte" + achados e recomendações.

## Deploy

Exclusivamente via GitHub Pages, publicando a pasta `docs/`.

## Estrutura

- `data/raw/`: CSVs originais do Kaggle (somente leitura, fora do git).
- `data/processed/`: dados derivados pelos scripts.
- `scripts/`: preparação dos dados e geração dos insumos do dashboard.
- `docs/`: site publicado no GitHub Pages.
- `.agents/skills/`: skills do projeto.

## Regras de segurança

- Nunca commitar CSVs ou ZIPs brutos de `data/raw/`.
- Não alterar, renomear nem apagar arquivos de `data/raw/`.
- Nunca commitar `.env` nem credenciais.
- Commits usam o e-mail noreply do GitHub, nunca e-mail pessoal.
- Só commitar, fazer push ou publicar com autorização explícita do usuário.
