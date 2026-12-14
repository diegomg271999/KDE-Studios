// 1. Configuración
const canvas = document.getElementById("miCanvas");
const ctx = canvas.getContext("2d");
const hero = document.getElementById("experiencia");
const btnEnergia = document.getElementById("btnEnergia");
const btnPausa = document.getElementById("btnPausa");
const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");

const RADIO_MOUSE = 170;   // alcance del cursor en px
const MAX_FUEGO = 2500;    // límite para mantener la fluidez
let flamitas = [], fuego = [], chispas = [];
let ancho = 0, alto = 0, anterior = null, reloj = 0;
let energia = false, pausado = movimientoReducido.matches;
const mouse = { x: null, y: null };

const aleatorio = (min, max) => Math.random() * (max - min) + min;

// 2. Texturas de fuego (se dibujan una sola vez y luego se reutilizan)
function crearTextura(r, g, b, alfa) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const t = c.getContext("2d");
    const grad = t.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r},${g},${b},${alfa})`);
    grad.addColorStop(0.4, `rgba(${r},${g},${b},${alfa * 0.6})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    t.fillStyle = grad;
    t.fillRect(0, 0, 64, 64);
    return c;
}
// Del centro caliente a la punta que se apaga
const texturas = [
    crearTextura(255, 240, 200, 0.55),
    crearTextura(255, 165, 40, 0.45),
    crearTextura(255, 75, 10, 0.35),
    crearTextura(130, 20, 5, 0.25)
];

// 3. Arreglo de objetos: cada flamita tiene sus propiedades
function crearFlamita() {
    return {
        x: aleatorio(30, ancho - 30), y: aleatorio(60, alto - 30),
        velocidadX: aleatorio(-18, 18), velocidadY: aleatorio(-12, 12),
        tamano: aleatorio(9, 15), fase: aleatorio(0, 6.28),
        calor: 0, pendiente: 0
    };
}

function ajustarCanvas() {
    const rect = hero.getBoundingClientRect();
    ancho = rect.width; alto = rect.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ancho * dpr; canvas.height = alto * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flamitas = Array.from({ length: ancho < 600 ? 16 : 32 }, crearFlamita);
    fuego = []; chispas = [];
    for (let i = 0; i < 60; i++) actualizar(1 / 60); // fuego ya encendido al abrir
    dibujar();
}

// 4. Emisores
function emitirFuego(f) {
    const s = f.tamano * (1 + f.calor * 1.8);
    fuego.push({
        x: f.x + aleatorio(-s, s) * 0.35, y: f.y + aleatorio(-2, 3),
        base: f.x, s: s * aleatorio(1.4, 2.1),
        vy: -aleatorio(45, 85) * (1 + f.calor * 1.6),
        edad: 0, vida: aleatorio(0.4, 0.7) * (1 + f.calor * 0.6),
        fase: f.fase
    });
}
function emitirChispa(x, y, fuerza) {
    chispas.push({
        x, y,
        vx: aleatorio(-60, 60) * fuerza, vy: aleatorio(-220, -60) * fuerza,
        edad: 0, vida: aleatorio(0.5, 1.4)
    });
}

// 5. Actualizar
function actualizar(delta) {
    reloj += delta;
    for (const f of flamitas) {
        f.x += f.velocidadX * delta;
        f.y += f.velocidadY * delta;
        if (f.x < 20 || f.x > ancho - 20) { f.velocidadX *= -1; f.x = Math.max(20, Math.min(ancho - 20, f.x)); }
        if (f.y < 50 || f.y > alto - 20) { f.velocidadY *= -1; f.y = Math.max(50, Math.min(alto - 20, f.y)); }

        // Calor: depende de la distancia al cursor
        let objetivo = energia ? 0.6 : 0;
        if (mouse.x !== null) {
            const d = Math.hypot(f.x - mouse.x, f.y - 20 - mouse.y);
            if (d < RADIO_MOUSE) objetivo = Math.max(objetivo, Math.min(1, (1 - d / RADIO_MOUSE) * 1.8));
        }
        // Se enciende rápido y se enfría despacio
        f.calor += (objetivo - f.calor) * Math.min(1, delta * (objetivo > f.calor ? 10 : 1.8));

        f.pendiente += (38 + f.calor * 55) * delta;
        while (f.pendiente >= 1) {
            if (fuego.length < MAX_FUEGO) emitirFuego(f);
            f.pendiente--;
        }
        if (Math.random() < (0.3 + f.calor * 9) * delta) emitirChispa(f.x, f.y - 15, 0.6 + f.calor);
    }

    for (const p of fuego) {
        p.edad += delta;
        p.y += p.vy * delta;
        p.x += Math.sin(reloj * 9 + p.fase + p.y * 0.06) * 34 * delta; // turbulencia
        p.x += (p.base - p.x) * delta * 2.2;                           // afina la punta
    }
    for (const c of chispas) {
        c.edad += delta;
        c.vx += aleatorio(-300, 300) * delta;
        c.vy += 45 * delta;
        c.x += c.vx * delta;
        c.y += c.vy * delta;
    }
    fuego = fuego.filter(p => p.edad < p.vida);
    chispas = chispas.filter(c => c.edad < c.vida);
}

// 6. Dibujar: "lighter" suma la luz, como el fuego real
function dibujar() {
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, ancho, alto);
    ctx.globalCompositeOperation = "lighter";

    for (const f of flamitas) { // halo de luz
        const r = f.tamano * (5 + f.calor * 8);
        ctx.globalAlpha = 0.25 + f.calor * 0.25;
        ctx.drawImage(texturas[2], f.x - r, f.y - r - 10, r * 2, r * 2);
    }
    for (const p of fuego) {
        const t = p.edad / p.vida;
        const color = t < 0.22 ? 0 : t < 0.5 ? 1 : t < 0.78 ? 2 : 3;
        const s = p.s * (1 - t * 0.75);
        ctx.globalAlpha = Math.min(1, t * 8) * (1 - t * t);
        ctx.drawImage(texturas[color], p.x - s / 2, p.y - s, s, s * 1.9);
    }
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    for (const c of chispas) {
        ctx.globalAlpha = 1 - c.edad / c.vida;
        ctx.strokeStyle = "#ffc25c";
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x - c.vx * 0.03, c.y - c.vy * 0.03);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

// 7. Cursor y toque
function moverPuntero(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
}
function soltarPuntero() { mouse.x = mouse.y = null; }
hero.addEventListener("pointermove", moverPuntero);
hero.addEventListener("pointerdown", e => {
    moverPuntero(e);
    if (pausado || e.target.closest("button")) return;
    for (let i = 0; i < 60; i++) emitirChispa(mouse.x, mouse.y, aleatorio(0.8, 1.8));
});
hero.addEventListener("pointerleave", soltarPuntero);
hero.addEventListener("pointercancel", soltarPuntero);

// 8. Botones: JavaScript y CSS cambian juntos
btnEnergia.addEventListener("click", () => {
    energia = !energia;
    hero.classList.toggle("energia", energia);
    btnEnergia.textContent = energia ? "Calmar el fuego" : "Avivar todo";
    btnEnergia.setAttribute("aria-pressed", energia);
});
function estadoPausa() {
    hero.classList.toggle("pausado", pausado);
    btnPausa.textContent = pausado ? "Reproducir movimiento" : "Pausar movimiento";
    btnPausa.setAttribute("aria-pressed", pausado);
}
btnPausa.addEventListener("click", () => { pausado = !pausado; estadoPausa(); });
movimientoReducido.addEventListener("change", e => { pausado = e.matches; estadoPausa(); });

// 9. Bucle principal con delta time
function animar(ahora) {
    if (anterior === null) anterior = ahora;
    const delta = Math.min((ahora - anterior) / 1000, 0.05);
    anterior = ahora;
    if (!pausado) { actualizar(delta); dibujar(); }
    requestAnimationFrame(animar);
}
window.addEventListener("resize", ajustarCanvas);
ajustarCanvas();
estadoPausa();
requestAnimationFrame(animar);
