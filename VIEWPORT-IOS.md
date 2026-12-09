# Altura da T2 no iPad/iPhone

Nos browsers com suporte a 100dvh, a altura da app segue as unidades dinamicas CSS, como na Duplex. plan-zoom.js deixa de fixar --app-viewport-height em pixels a partir de visualViewport.height. Uma altura transitoria no arranque, durante barras do navegador ou zoom podia ficar retida ate mudar de piso. A textura de fundo tambem passa a usar diretamente a altura nativa, independente dessa variavel.

Preservar zoom/pan limitado a planta, reset ao mudar de piso e os insets de seguranca existentes. Safari antigo sem dvh continua com o fallback standalone protegido contra teclado e zoom nativo. Nenhuma configuracao, associacao, leitura ou comando Shelly foi alterado. A Duplex nao foi alterada.

Validacao: 10 testes Node aprovados. No WebKit, uma visualViewport ficticia180px mais baixa reproduziu a faixa na versao anterior, preenchida ao descer/subir de piso. Com a correcao, altura completa desde o inicio; resize, rotacao, teclado, zoom da planta, transicao de piso e contentor Meteo passaram em768x1024 e390x844. Rede bloqueada e sem contas/dispositivos/comandos reais. Este ensaio macOS/WebKit nao substitui a confirmacao final na WebApp instalada em iOS.

Ensaio reproduzivel no macOS:

    python3 tests/plan-viewport-fixture.py /tmp/t2-viewport.html
    swiftc tests/verify-plan-viewport.swift -o /tmp/t2-viewport-check
    /tmp/t2-viewport-check /tmp/t2-viewport.html 768 1024 /tmp/t2-viewport.png

O verificador abre uma WKWebView isolada sem persistencia, bloqueia HTTP/HTTPS e redimensiona apenas a janela ficticia em resposta ao teste.
