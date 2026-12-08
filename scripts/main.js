/**
 * @file scripts/main.js
 * @description Ponto de entrada (boot) do jogo PvP Livre e listeners globais de ciclo de vida
 * da aba/janela (visibilitychange, pagehide, gestos e menu de contexto).
 * Depende de todos os módulos anteriores de api/ e scripts/.
 */

function iniciar() {
    CL = escolherClima(C.video.clima === 'auto' ? undefined : parseInt(C.video.clima));
    luzDir = CL.luz.x > V_WIDTH / 2 ? -1 : 1;
    botDifficulty = C.dificuldade || 'fácil';

    aplicarLayout();
    gerarGotas();
    gerarNuvens();
    gerarPocas();
    gerarAmbientes();
    aplicarEstiloBotoes();
    construirConfig();
    atualizarAjuda();
    marcarSkin();
    jogador.skin = C.skin || 'guerreiro';

    if (typeof PvpAPI !== 'undefined' && PvpAPI.carregarCatalogo) {
        PvpAPI.carregarCatalogo();
    }

    if (C.nome) {
        $('username-input').value = C.nome.replace(/✔️/g, "").trim();
        atualizarNomes();
        if (typeof PvpAPI !== 'undefined' && PvpAPI.registrarUsuario) {
            PvpAPI.registrarUsuario({ nome: C.nome, skin: C.skin });
        }
        showScreen('screen-main');
    } else {
        showScreen('screen-name');
    }

    ultimoT = 0;
    marcaFps = performance.now();
    rafId = requestAnimationFrame(loopPrincipal);
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        ultimoT = 0;
        acumulador = 0;
    } else {
        inputs.left = inputs.right = inputs.jump = false;
        if (emPartida && gameMode === 'bot' && !fim) {
            pausado = true;
            showScreen('screen-pause');
        }
    }
});

window.addEventListener('pagehide', () => { encerrarConexao(); });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (telaAtual === 'game') e.preventDefault() });

if (document.readyState === 'complete' || document.readyState === 'interactive') iniciar();
else window.addEventListener('DOMContentLoaded', iniciar);
