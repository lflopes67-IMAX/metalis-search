# METALIS SEARCH 1.019.2027 · GPCET / UFSM

## Atualização das versões 1.014 a 1.016
Salve a busca e o ZIP antes de atualizar. Substitua os seis arquivos na raiz de metalis-search-web, mantendo o serviço existente e suas variáveis. Aguarde o deploy e entre novamente. Use Abrir busca para recuperar o arquivo .search.json. A busca salva não guarda os PDFs.

Na aba METALIS, selecione o conjunto e gere o pacote, com ou sem baixar PDFs. O ZIP contém a coleta completa na planilha de auditoria. Somente os registros do manifesto entram no METALIS 4.011. Não publique dados de pesquisa no GitHub.

Recuperar PDFs abertos tenta links diretos e consulta DOIs. Para habilitar o Unpaywall, adicione UNPAYWALL_EMAIL com seu e-mail de contato no Environment do Render. OPENALEX_API_KEY permite informar uma chave OpenAlex. Mantenha as credenciais no Render. Sem essas variáveis, o sistema tenta Crossref e OpenAlex sem chave. Serviços externos podem limitar consultas. O servidor aceita somente domínios acadêmicos da lista em server.mjs, inclusive nos redirecionamentos. O acesso aberto não garante download automático. Falhas aparecem em Ver arquivos e anexar PDFs. Confira a correspondência antes da análise.

## Apenas para instalação inicial

1. Extraia o ZIP. No repositório privado metalis-search-web, use Add file → Upload files ou o link uploading an existing file. Arraste os seis arquivos para a raiz e confirme em Commit changes. Se já existir README.md, use o deste pacote. Não ative GitHub Pages para este repositório.
2. No painel do Render, use New → Blueprint. Autorize o repositório privado, selecione a branch main e mantenha render.yaml na raiz. Revise a configuração do Web Service no plano Free.
3. No Render, defina LOGIN_GPCET com uma senha exclusiva aleatória de pelo menos 16 caracteres e SERPAPI_KEY com a chave privada da SerpApi. Não coloque valores secretos no GitHub. A senha do METALIS deve ser diferente da chave, da senha do Google e da senha do GitHub.
4. Confirme o Blueprint e aguarde Live. Abra a URL HTTPS indicada pelo Render. Entre com o usuário gpcet e a senha de LOGIN_GPCET. Em 04, clique em Ativar acesso GPCET, selecione uma página e marque somente Google Acadêmico no primeiro teste. Confira o protocolo e os resultados. Teste depois as seis bases. Para o GPCET, use inicialmente um link para essa URL. O serviço bloqueia incorporação em iframe.
5. Se o serviço já estiver configurado como Web Service manual, use Node 24, build node --version, início node server.mjs e verificação /health. Para domínio personalizado defina APP_URL com a origem https completa e use somente essa URL.

## Pesquisadores e controle de acesso

Em Environment do serviço, crie uma variável LOGIN_NOME por usuário. Exemplo de nome de variável LOGIN_DIEGO, usuário diego. Use de 2 a 36 letras sem acento, números ou sublinhados no identificador. Gere senhas exclusivas em gerenciador de senhas. Entregue-as por canal privado. Para revogar ou trocar, retire ou altere a variável e reinicie. Não distribua a senha de gpcet. O piloto é para um grupo restrito. Não há cadastro aberto nem recuperação de senha por e-mail.

Cada sessão expira em quatro horas ou na reinicialização do servidor. Use Salvar busca antes de sair, atualizar ou fechar. A busca fica no navegador e no arquivo exportado pelo pesquisador. O servidor não mantém uma biblioteca de pesquisas. Para o Google Acadêmico, o serviço recebe a chave individual quando informada e envia a consulta para a SerpApi. As chaves individuais ficam na memória da sessão. A chave institucional fica na configuração do servidor. O navegador consulta as demais bases diretamente.

## Franquia

Sem DATA_DIR, o piloto reserva a chave institucional para gpcet. Outros acessos podem usar as cinco bases e a consulta assistida, ou validar uma chave SerpApi própria. Contadores locais do piloto reiniciam com o serviço. O saldo externo da SerpApi independe desse contador.

Para compartilhar a franquia entre contas, configure um único serviço com disco persistente montado em /var/data e defina DATA_DIR=/var/data somente depois de montar o disco. Não use uma pasta temporária. A contratação é opcional e envolve custos no Render. A aplicação guarda no disco somente identificador, mês UTC e contagem de solicitações institucionais. USER_LIMIT e GROUP_LIMIT aceitam inteiros positivos. Valores iniciais de 10 páginas por usuário e 200 para o grupo por mês. Cada tentativa de página conta, inclusive em falhas, diferentemente da contabilidade do provedor. Ajuste conforme o plano real. A cota por mês civil pode divergir da data de renovação do provedor. A troca para a chave individual requer clicar em Validar chave individual.

Se o login indicar erro de URL, confira APP_URL e o domínio acessado. Ao reativar um serviço adormecido, aguarde a inicialização e faça login novamente. Para manter a versão anterior, não altere o repositório metalis-search nem o seu endereço.

Em Resultados → METALIS, use Testar conexão com o servidor. O teste confere sessão, versão e presença das configurações, sem validar credenciais externas. A rota alternativa pertence ao mesmo serviço.
A versão 1.019 consulta o conversor de DOI do PubMed Central e tenta o PDF público da versão 1 do registro correspondente. Confira a versão do documento e o DOI antes de incluí-lo. Nem todos os depósitos têm PDF disponível.

Atualização 1.019. O administrador publica os arquivos no mesmo repositório privado. O pesquisador usa o endereço existente. Em Resultados → METALIS escolha o conjunto e continue com ou sem PDFs. O ZIP contém LIMITACOES.txt, a planilha completa e os textos disponíveis. Não compartilhe o pacote publicamente. Para anexar vários PDFs use números da coleta atual e confira os títulos.
