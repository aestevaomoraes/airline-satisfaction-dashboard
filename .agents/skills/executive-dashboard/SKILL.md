---
name: executive-dashboard
description: Use ao criar, alterar ou revisar um dashboard executivo web estático (HTML/CSS/JS) alimentado por cubos JSON agregados. Cobre layout responsivo, tema claro/escuro, bloco "Leitura do recorte", achados e recomendações, e integridade dos cálculos no navegador.
---

# Dashboard executivo

## UI/UX

- Responsivo, sem rolagem horizontal a partir de 360 px: no desktop, grade com KPIs no topo; no mobile, uma coluna e filtros recolhíveis.
- Ordem de leitura: filtros ativos → KPIs → "Leitura do recorte" → gráficos → achados e recomendações.
- Botão manual de tema claro/escuro, sempre visível, com `aria-label`.
  - Persistir a escolha em `localStorage`; sem escolha salva, seguir `prefers-color-scheme`.
  - Aplicar o tema antes da primeira pintura, para não piscar.
  - Gráficos usam as mesmas variáveis CSS e mudam junto com o tema.
- Paleta executiva sóbria: neutros para estrutura, uma cor de destaque, e cores de alerta só para alertas.
- Contraste mínimo WCAG AA (4,5:1 no texto, 3:1 em elementos gráficos) nos dois temas.
- Não depender só de cor: acompanhar com rótulo, sinal ou ícone.
- Filtros operáveis por teclado, com opção de limpar todos.
- Textos em português; números em `pt-BR`.

## Leitura do recorte

Bloco que se atualiza a cada mudança de filtro e contém:

1. **Resumo:** quais filtros estão ativos, total de passageiros e % do total, taxa de satisfação.
2. **Comparação com a média geral do dataset**, em pontos percentuais (p.p.), com direção explícita ("6,2 p.p. acima"). A referência vem de `metadata`, não muda com os filtros.
3. **Destaques:** serviços com melhor e pior média no recorte e a diferença para a média geral de cada um.
4. **Alerta de amostra:** se `0 < n < 500`, aviso discreto de recorte pequeno e conclusões apresentadas como indicativas.

## Achados e recomendações

- Cada achado traz o número que o sustenta e a base de comparação.
- Cada recomendação é uma ação concreta, ligada a um achado, com o público ou serviço alvo.
- Os dados são observacionais: escrever "está associado a", nunca "causa".
- Priorizar pelo desvio em relação à média geral e pelo número de passageiros afetados.
- Com `n < 500`, não recomendar investimento; sugerir ampliar o recorte ou investigar.
- Textos gerados por regra: nenhuma afirmação fixa que um filtro possa tornar falsa.

## Integridade dos cubos JSON

- Somar primeiro, dividir depois. Média: `soma(sum) / soma(count)`. Taxa: `soma(sat) / soma(n)`.
- Nunca fazer média das médias nem média de percentuais.
- Exibir "sem dados" quando `count == 0` ou `n == 0`; nunca `0`, `NaN` ou `Infinity`.
- Arredondar só na exibição.
- Mostrar o que foi excluído: nota 0 é "não avaliado", fica fora das médias, e o painel informa quantidade e percentual (`zeros / n`) no recorte.
- Valores ausentes aparecem como "Sem informação" e continuam nas contagens gerais.
- Rótulos, opções de filtro e referências gerais vêm do JSON, sem números copiados no código.
- Antes de entregar, conferir os totais sem filtro contra `metadata`.

## Neste projeto

- Dados: `docs/data/summary.json` (`metadata`, `filters`, `cube`), gerado por `scripts/build_data.py`.
- Site publicado a partir de `docs/`; usar caminhos relativos (GitHub Pages serve em subpasta).
- Regras de segurança e deploy: `AGENTS.md`.
