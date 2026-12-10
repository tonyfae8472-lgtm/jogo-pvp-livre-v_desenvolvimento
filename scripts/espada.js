/* ==================================================================
   ESPADAS DA LOJA
   Script clássico (sem import/export). Cada espada é só visual:
   o dano continua o mesmo para todas (combate justo).
   A paleta usa as mesmas chaves que desenharEspada() lê no motor:
   ouro (guarda e pomo), couro (cabo) e emissivo (brilho da lâmina).
   ================================================================== */
const ESPADAS = {
    guerreiro: {
        nome: 'Espada do Guerreiro',
        descricao: 'Aço polido com guarda dourada',
        preco: 0,
        paleta: { ouro:'#d8a63c', couro:'#6b4526', emissivo:null }
    },
    cyber: {
        nome: 'Espada do Robô Cibernético',
        descricao: 'Lâmina com núcleo de energia',
        preco: 30,
        paleta: { ouro:'#00d6b4', couro:'#2b3742', emissivo:'#4dffe0' }
    },
    mago: {
        nome: 'Espada do Mago Sombrio',
        descricao: 'Brilho violeta encantado',
        preco: 40,
        paleta: { ouro:'#c9a2f5', couro:'#31194a', emissivo:'#c77dff' }
    },
    solar: {
        nome: 'Lâmina Solar',
        descricao: 'Forjada com a luz do amanhecer',
        preco: 55,
        paleta: { ouro:'#ffcf3a', couro:'#7a3b10', emissivo:'#ffb347' }
    },
    minecraft_azul: {
        nome: 'Espada de Diamante',
        descricao: 'Exclusiva de operador',
        preco: 0,
        soOperador: true,
        pixel: true,
        paleta: { ouro:'#05ffff', couro:'#0b2a7a', emissivo:'#4de0ff' }
    }
};

const ESPADA_PADRAO = 'guerreiro';

function espadaInfo(id){
    return ESPADAS[id] || ESPADAS[ESPADA_PADRAO];
}

function espadaExiste(id){
    return Object.prototype.hasOwnProperty.call(ESPADAS, id);
}
