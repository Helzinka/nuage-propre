import { JUNK_TYPES, type JunkId } from '../data/junk';
import { ECONOMY, UPGRADES, type Upgrade, type UpgradeId } from '../data/upgrades';

/**
 * Argent et effet rebond. Nettoyer fait consommer davantage : l'entreprise paie mieux
 * (le rendement ne baisse jamais), mais la pollution grimpe plus vite que le nettoyage.
 */
export class Economy {
  credits = 0;
  /** Propreté du ciel, de 0 à 1. */
  clean: number = ECONOMY.startClean;
  readonly levels: Record<UpgradeId, number> = { reel: 0, colleague: 0, crane: 0 };

  /** Valeur de base de tout ce qui a été retiré. */
  private removed = 0;
  /** Valeur retirée par seconde, lissée. */
  private flow = 0;

  get yield(): number {
    return 1 + this.removed / ECONOMY.yieldStep;
  }

  collect(junk: JunkId): number {
    const { value } = JUNK_TYPES[junk];
    const gain = Math.round(value * this.yield);
    this.credits += gain;
    this.removed += value;
    this.flow += value / ECONOMY.flowMemory;
    return gain;
  }

  update(dt: number): void {
    // Le ciel attend la première prise : on laisse le temps d'apprendre le geste.
    if (this.removed === 0) return;
    this.flow *= Math.exp(-dt / ECONOMY.flowMemory);
    const target = this.flow / (this.flow + ECONOMY.consumption * this.yield);
    this.clean += (target - this.clean) * (1 - Math.exp(-dt / ECONOMY.skyInertia));
  }

  cost(id: UpgradeId): number {
    const { cost, growth }: Upgrade = UPGRADES[id];
    return Math.round(cost * growth ** this.levels[id]);
  }

  isMaxed(id: UpgradeId): boolean {
    return this.levels[id] >= UPGRADES[id].maxLevel;
  }

  isOffered(id: UpgradeId): boolean {
    const { after }: Upgrade = UPGRADES[id];
    return after ? this.levels[after as UpgradeId] > 0 : this.removed > 0;
  }

  canBuy(id: UpgradeId): boolean {
    return this.isOffered(id) && !this.isMaxed(id) && this.credits >= this.cost(id);
  }

  buy(id: UpgradeId): boolean {
    if (!this.canBuy(id)) return false;
    this.credits -= this.cost(id);
    this.levels[id]++;
    return true;
  }
}
