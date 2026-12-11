// Clima de Natal da Cliva (neve no site e gorrinho na logo).
// Liga e desliga sozinho: de 1º de dezembro a 6 de janeiro (dia de Reis).
// O script roda antes de a página aparecer e marca <html data-xmas>; o CSS e a
// neve só olham essa marca. Assim as páginas estáticas não precisam de novo
// deploy em janeiro.
export const XMAS_SCRIPT = `(function(){try{var d=new Date(),m=d.getMonth();if(m===11||(m===0&&d.getDate()<=6))document.documentElement.setAttribute("data-xmas","")}catch(e){}})();`;
