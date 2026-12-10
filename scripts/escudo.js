/* ==================================================================
   ESCUDOS DA LOJA
   Script clássico (sem import/export). Cada escudo é só visual:
   o bloqueio continua 100% para todos (combate justo).
   A paleta usa as mesmas chaves que desenharEscudo() lê no motor:
   metal, metalEsc (sombra do metal), ouro (borda) e pano (emblema).
   ================================================================== */
const ESCUDOS = {
    guerreiro: {
        nome: 'Escudo do Guerreiro',
        descricao: 'Aço resistente com emblema vermelho',
        preco: 0,
        paleta: { metal:'#98a4b2', metalEsc:'#4d545e', ouro:'#d8a63c', pano:'#8e2222' }
    },
    cyber: {
        nome: 'Escudo do Robô Cibernético',
        descricao: 'Liga escura com bordas de energia',
        preco: 15,
        paleta: { metal:'#5c7186', metalEsc:'#1b232b', ouro:'#00d6b4', pano:'#182530' }
    },
    mago: {
        nome: 'Escudo do Mago Sombrio',
        descricao: 'Placas violetas com runas',
        preco: 30,
        paleta: { metal:'#6c4aa0', metalEsc:'#2a1740', ouro:'#c9a2f5', pano:'#4b2a78' }
    },
    cristal: {
        nome: 'Escudo de Cristal',
        descricao: 'Transparente como gelo',
        preco: 45,
        paleta: { metal:'#8fd8ff', metalEsc:'#2a5b8a', ouro:'#e8f6ff', pano:'#3aa0e0' }
    },
    minecraft_azul: {
        nome: 'Escudo Azul',
        descricao: 'Exclusivo de operador',
        preco: 0,
        soOperador: true,
        paleta: { metal:'#1b8fff', metalEsc:'#050a38', ouro:'#05ffff', pano:'#1124cf' }
    }
};

const ESCUDO_PADRAO = 'guerreiro';

function escudoInfo(id){
    return ESCUDOS[id] || ESCUDOS[ESCUDO_PADRAO];
}

function escudoExiste(id){
    return Object.prototype.hasOwnProperty.call(ESCUDOS, id);
}
