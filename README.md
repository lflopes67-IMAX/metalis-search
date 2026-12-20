# METALIS SEARCH

Sistema Inteligente de Busca e Recuperação de Artigos Científicos

**Versão 1.001.2027** · Luis Felipe Dias Lopes · GPCET / UFSM

Abra `index.html` no Chrome ou Edge atualizado. A interface funciona como página estática, sem instalação de servidor. A busca requer internet e envia os termos e o período às bases selecionadas.

1. Substitua o exemplo por seus conceitos. Separe sinônimos por vírgula (OR) e conceitos por linha (AND).
2. Confira a expressão, o intervalo, os idiomas e os critérios de exclusão.
3. Escolha OpenAlex e/ou Europe PMC, defina o limite por base e clique em **Buscar artigos**.
4. Confira o estado de cada base. Uma busca parcial ou com falha precisa ser registrada como tal.
5. Use **Baixar Excel** antes de fechar ou atualizar a página. A sessão não fica salva.

O limite vale antes dos filtros. A identificação de revisões usa título e tipo de publicação. Confira exclusões e coincidências de título e ano manualmente. Os links de PDF dependem dos metadados disponíveis.

## Hospedagem

Para publicação pública opcional no GitHub Pages, use a raiz da branch main. Não inclua credenciais, chaves ou resultados privados no repositório.

A exportação usa SheetJS CE, incorporado ao HTML com a licença Apache 2.0.
