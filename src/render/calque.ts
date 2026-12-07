/**
 * Calque pré-rendu à l'échelle exacte de l'écran.
 *
 * Le décor peint (image de 2400 px réduite à chaque image), le dégradé du sol et l'étalonnage
 * (voile coloré + vignette) ne changent pas d'une image à l'autre : les recalculer coûtait plus de
 * la moitié du dessin sur un téléphone d'entrée de gamme (et sur l'émulateur Android sans carte
 * graphique). On les peint une fois dans un canevas à la taille réelle, puis on le pose au pixel
 * près. Le calque n'est repeint que si son contenu (`cle`) ou sa taille à l'écran change.
 */
export class Calque {
  private canvas: HTMLCanvasElement | null = null;
  private cle = '';
  /** Nombre de fois où le calque a été repeint (tests, diagnostic). */
  repeints = 0;

  constructor(private readonly creer: () => HTMLCanvasElement = () => document.createElement('canvas')) {}

  /**
   * Dessine le calque de `w` × `h` unités du monde au point (`x`, `y`) sous la transformation courante.
   * `peindre` dessine le contenu en coordonnées locales (0, 0)-(w, h). Si la transformation n'est
   * pas une simple mise à l'échelle uniforme suivie d'une translation, on peint directement.
   */
  poser(ctx: CanvasRenderingContext2D, cle: string, x: number, y: number, w: number, h: number, peindre: (g: CanvasRenderingContext2D) => void): void {
    const m = ctx.getTransform();
    if (m.b !== 0 || m.c !== 0 || !(m.a > 0) || Math.abs(m.a - m.d) > 1e-9) {
      ctx.save();
      ctx.translate(x, y);
      peindre(ctx);
      ctx.restore();
      return;
    }
    const dw = Math.max(1, Math.round(w * m.a));
    const dh = Math.max(1, Math.round(h * m.a));
    const c = (this.canvas ??= this.creer());
    const k = `${cle}|${dw}x${dh}`;
    if (k !== this.cle) {
      c.width = dw;
      c.height = dh;
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.setTransform(dw / w, 0, 0, dh / h, 0, 0);
      peindre(g);
      this.cle = k;
      this.repeints++;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(c, Math.round(m.e + m.a * x), Math.round(m.f + m.d * y));
    ctx.setTransform(m);
  }
}
