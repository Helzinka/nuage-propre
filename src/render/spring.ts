/** Ressort amorti : on lui donne un coup, il revient vers sa cible. */
export class Spring {
  value = 0;
  private velocity = 0;

  constructor(
    private readonly stiffness: number,
    private readonly damping: number,
  ) {}

  kick(velocity: number): void {
    this.velocity += velocity;
  }

  update(target: number, dt: number): number {
    // Petits pas fixes : même mouvement à 60 et à 144 images par seconde.
    const steps = Math.max(1, Math.ceil(dt / 0.005));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += ((target - this.value) * this.stiffness - this.velocity * this.damping) * h;
      this.value += this.velocity * h;
    }
    return this.value;
  }
}
