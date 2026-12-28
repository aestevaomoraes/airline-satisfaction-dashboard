# Satisfação de passageiros aéreos — Painel executivo

Painel interativo sobre a satisfação de passageiros de companhias aéreas, com filtros cruzados, leitura executiva dinâmica e tema claro/escuro.

**Demonstração:** https://aestevaomoraes.github.io/airline-satisfaction-dashboard/ *(link previsto para o GitHub Pages; ainda não publicado)*

## Objetivo e dados

Análise da satisfação de passageiros com base no desafio Kaggle **Playground Series S6E10 — Predicting Airline Satisfaction**, usando o `train.csv` com 699.635 registros.

Os CSVs brutos não ficam no repositório. Eles são agregados em um cubo JSON de 432 KB, gerado por script.

## Recursos

- Filtros por classe, tipo de viagem, fidelidade, gênero, faixa etária e distância do voo, com resposta instantânea no navegador.
- Satisfação por faixa de atraso na chegada, com a referência da base completa.
- Notas médias dos 13 serviços, recalculadas para cada recorte.
- **Leitura do recorte:** resumo, comparação com a média geral e achados e recomendações que mudam com os filtros, com alerta para recortes pequenos.
- Tema claro/escuro salvo no navegador.
- Layout responsivo, de desktop a celular.
- Gráficos em SVG e CSS, sem dependências externas.

## Principais achados

- **Classe:** passageiros da classe Executiva têm 72,5% de satisfação; os da Econômica, 16,8%.
- **Atraso:** passageiros com atraso na chegada têm satisfação de 35,1%, contra 45,2% sem atraso.
- **Notas:** Manuseio de bagagem tem a maior média (3,81); Wi-Fi a bordo, a menor (2,83).
- **Notas 0:** são tratadas como "não avaliado" e ficam fora das médias. O painel informa a quantidade e o percentual em cada recorte.

Os dados são observacionais: as diferenças indicam associação, não causa.

## Arquitetura de engenharia de harness

O projeto foi configurado para que agentes de IA sigam as mesmas regras:

- `AGENTS.md`: fonte única da verdade, com objetivo, deploy, estrutura e regras de segurança.
- `CLAUDE.md`: aponta para o `AGENTS.md`.
- `.agents/skills/executive-dashboard/SKILL.md`: skill com regras de UI/UX, análise executiva e integridade dos cálculos.
- `.gitignore`: impede que CSVs e ZIPs brutos sejam versionados.
- `.github/workflows/validate.yml`: CI que confere os dados brutos, os arquivos do site e a integridade do cubo JSON.

## Como reproduzir

Requisitos: Python 3.10 ou superior. Não há dependências externas.

1. Coloque `train.csv` e `test.csv` em `data/raw/`.
2. Gere o cubo JSON:
   ```
   python scripts/build_data.py
   ```
3. Valide o resultado:
   ```
   python scripts/validate_json.py
   ```
4. Abra o painel localmente:
   ```
   python -m http.server 8000 --directory docs
   ```
   Depois acesse http://localhost:8000.

## Estrutura

```
data/raw/        CSVs originais (fora do git)
data/processed/  dados derivados
docs/            site publicado no GitHub Pages
scripts/         build_data.py, validate_json.py, inspect_data.py
```
