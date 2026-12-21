# Liquid Glass — T2 2.301 / Condados 1.385

Camada visual dos banners, barras e painéis MeteoNL: transparência azul neutra, reflexo superior estático, contorno luminoso e sombra interior inferior para sugerir espessura. Texto mantém base escura suficiente, enquanto o cenário participa na cor do vidro. Sem deslocar elementos, alterar tamanhos ou introduzir animações, filtros SVG, imagens ou JavaScript.

As cores de funcionamento, erros, emissor/recetor e seleções continuam nas folhas responsáveis. MeteoNL mantém a exclusão explícita do vidro no modo vermelho; o desfoque dos painéis baixa de 24px para 16px. Navegadores sem backdrop-filter mantêm a base translúcida e os reflexos estáticos.

Validação por compilação das fontes MeteoNL e testes existentes. O resultado visual e a fluidez no Samsung físico precisam de confirmação no dispositivo.

Revisão T2 2.302 / Condados 1.386: reduzir relevo uniforme; contornos finos com brilho localizado, reflexos radiais nos cantos e faixa oblíqua suave. Superfície MeteoNL mais transparente e reflexos interiores sem pseudo-elementos, sem aumentar o desfoque ou introduzir animação. Não simula refração ótica real.

Contorno T2 2.303 / Condados 1.387: remover sombras interiores contínuas e reduzir a opacidade da linha dos banners e barras. Na MeteoNL, as camadas interiores são mantidas e o contorno de 1px recebe dois brilhos localizados, separados por zonas quase transparentes. O brilho usa uma máscara CSS estática que exclui o centro, sem receber toques; navegadores sem suporte mantêm a linha ténue. Sem animações; preserva o interior e o modo vermelho.
